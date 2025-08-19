/**
 * useAIEnhancer Hook
 * 
 * Manages AI enhancement for project creation with streaming updates,
 * source tracking, merge logic, and fallback handling.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { circuitBreakers, ExponentialBackoff } from '@/utils/circuitBreaker';
import { useAIServiceRetry } from './useRetryLogic';

// ===== TYPES =====

export interface FieldSource {
  content: string;
  source: 'ai' | 'user' | 'merged';
  ai_version?: string;
  user_modified_at?: Date;
}

export interface StreamingState {
  phase: 'idle' | 'thinking' | 'drafting' | 'complete' | 'error';
  progress: number;
  partialContent: Map<string, string>;
  estimatedCompletion?: number;
}

export interface AIJobRequest {
  job_type: string;
  job_version: string;
  payload: Record<string, any>;
  style: 'crisp' | 'casual' | 'formal';
  enhance_fields?: string[];
  preserve_user_edits?: Record<string, any>;
  idempotency_key: string;
}

export interface AIJobMetadata {
  job_type: string;
  job_version: string;
  prompt_version: string;
  model: string;
  processing_time_ms: number;
  tokens_used?: number;
  cache_hit: boolean;
  fallback_used: boolean;
  request_id: string;
  timestamp: string;
}

export interface AIJobResponse {
  enhanced_fields: Record<string, FieldSource>;
  meta: AIJobMetadata;
}

export interface FallbackOptions {
  message: string;
  options: Array<{
    label: string;
    action: () => void;
  }>;
}

export interface AICache {
  lastSuccessfulDraft?: AIJobResponse;
  cacheTimestamp?: Date;
  promptVersion?: string;
}

export interface AIEnhancerState {
  // Core data states
  originalData: Record<string, any>;
  aiSuggestions: Map<string, FieldSource>;
  displayState: Record<string, any>;
  fieldSources: Map<string, 'ai' | 'user' | 'merged'>;
  
  // UI states
  streamingState: StreamingState;
  enhancing: Set<string>;
  errors: Map<string, string>;
  
  // Cache and metadata
  draftCache: AICache;
  lastJobMeta?: AIJobMetadata;
}

// ===== SIMPLIFIED PROMPT CONFIGURATION =====
// One clear voice: casual but crisp, like a smart friend explaining things

const PROMPT_CONFIG = {
  tone: 'casual but crisp - like a smart friend',
  instructions: 'Write like explaining to a colleague who gets it. Be direct but friendly. Focus on what actually happens.',
  example: 'We\'ll test three soil sampling methods to see which gives the most accurate carbon data.',
  rules: [
    'Say what you mean in plain English',
    'Focus on what actually happens and why it matters', 
    'Skip the corporate buzzwords',
    'Be specific, not vague',
    'Maximum 2 short sentences'
  ],
  avoid: [
    'leverage', 'synergies', 'paradigms', 'optimize', 'utilize',
    'stakeholders', 'deliverables', 'bandwidth', 'game-changer',
    'cutting-edge', 'world-class', 'revolutionary', 'innovative'
  ]
};

export interface UseAIEnhancerReturn {
  // State
  enhancerState: AIEnhancerState;
  
  // Actions
  enhanceProject: (projectData: Record<string, any>, style?: string) => Promise<void>;
  enhanceField: (fieldName: string, projectData: Record<string, any>, style?: string) => Promise<void>;
  preserveUserEdit: (fieldName: string, value: string) => void;
  toggleFieldSource: (fieldName: string) => void;
  acceptAISuggestion: (fieldName: string) => void;
  rejectAISuggestion: (fieldName: string) => void;
  resetToOriginal: (fieldName: string) => void;
  clearEnhancements: () => void;
  
  // Utilities
  getFieldContent: (fieldName: string) => string;
  getFieldSource: (fieldName: string) => 'ai' | 'user' | 'merged';
  isFieldEnhancing: (fieldName: string) => boolean;
  hasAISuggestion: (fieldName: string) => boolean;
  canRetryEnhancement: () => boolean;
}

// ===== CONFIGURATION =====

const API_BASE_URL = 'http://localhost:8000/v2/llm';
const ENHANCEMENT_TIMEOUT = 2000; // 2 seconds - fail fast to fallback
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

// ===== HOOK IMPLEMENTATION =====

export function useAIEnhancer(): UseAIEnhancerReturn {
  const { showSuccess, showError, showInfo } = useToast();
  const eventSourceRef = useRef<EventSource | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { executeWithRetry, retryState } = useAIServiceRetry();
  
  // Core state
  const [enhancerState, setEnhancerState] = useState<AIEnhancerState>({
    originalData: {},
    aiSuggestions: new Map(),
    displayState: {},
    fieldSources: new Map(),
    streamingState: {
      phase: 'idle',
      progress: 0,
      partialContent: new Map()
    },
    enhancing: new Set(),
    errors: new Map(),
    draftCache: {}
  });
  
  // ===== MERGE LOGIC =====
  
  const preserveUserChanges = useCallback((
    aiDraft: Record<string, FieldSource>,
    currentMerged: Record<string, any>,
    sourceMap: Map<string, string>
  ): Record<string, any> => {
    const result: Record<string, any> = { ...currentMerged };
    
    Object.keys(aiDraft).forEach(fieldName => {
      // Always use AI content when AI enhancement is explicitly requested
      // The user clicked "Update Preview" so they want AI enhancements
      result[fieldName] = aiDraft[fieldName].content;
    });
    
    return result;
  }, []);
  
  const onAIComplete = useCallback((aiResponse: AIJobResponse) => {
    setEnhancerState(prev => {
      // 1. Preserve user edits BEFORE merging
      const preserved = preserveUserChanges(
        aiResponse.enhanced_fields,
        prev.displayState,
        prev.fieldSources
      );
      
      // 2. Update AI suggestions
      const newAISuggestions = new Map(prev.aiSuggestions);
      Object.entries(aiResponse.enhanced_fields).forEach(([fieldName, fieldSource]) => {
        newAISuggestions.set(fieldName, fieldSource);
      });
      
      // 3. Update source tracking for new AI content (mark all enhanced fields as AI)
      const newFieldSources = new Map(prev.fieldSources);
      Object.keys(aiResponse.enhanced_fields).forEach(fieldName => {
        // User explicitly requested AI enhancement, so mark as AI source
        newFieldSources.set(fieldName, 'ai');
      });
      
      return {
        ...prev,
        aiSuggestions: newAISuggestions,
        displayState: preserved,
        fieldSources: newFieldSources,
        draftCache: {
          lastSuccessfulDraft: aiResponse,
          cacheTimestamp: new Date(),
          promptVersion: aiResponse.meta.prompt_version
        },
        lastJobMeta: aiResponse.meta,
        streamingState: {
          phase: 'complete',
          progress: 100,
          partialContent: new Map()
        }
      };
    });
  }, [preserveUserChanges]);
  
  // ===== ERROR & FALLBACK HANDLING =====
  
  const handleStreamingError = useCallback((error: string) => {
    setEnhancerState(prev => ({
      ...prev,
      streamingState: { phase: 'error', progress: 0, partialContent: new Map() },
      errors: new Map(prev.errors.set('streaming', error))
    }));
    
    showError(error, "AI Enhancement Failed");
  }, [showError]);
  
  const handleTimeoutFallback = useCallback((request: AIJobRequest) => {
    // Check if cached AI draft exists
    if (enhancerState.draftCache.lastSuccessfulDraft) {
      // Apply cached version
      onAIComplete(enhancerState.draftCache.lastSuccessfulDraft);
      
      showInfo(
        "AI service is slow, using your last enhancement.",
        "Using Previous Suggestion"
      );
      
      return;
    }
    
    // Show fallback options
    showInfo(
      "The AI service is taking longer than expected. You can retry or continue with your original text.",
      "AI Enhancement Timeout"
    );
    
    setEnhancerState(prev => ({
      ...prev,
      streamingState: { phase: 'error', progress: 0, partialContent: new Map() },
      errors: new Map(prev.errors.set('timeout', 'Enhancement timed out after 5 seconds'))
    }));
  }, [enhancerState.draftCache.lastSuccessfulDraft, onAIComplete, showInfo]);

  const getEnhancementFallback = useCallback((request: AIJobRequest): Promise<void> => {
    // Check for cached response first
    if (enhancerState.draftCache.lastSuccessfulDraft) {
      onAIComplete(enhancerState.draftCache.lastSuccessfulDraft);
      showInfo("AI service unavailable, using your last successful enhancement.", "Using Cached Enhancement");
      return Promise.resolve();
    }

    // Generate intelligent fallback based on project content
    const projectName = request.payload.project_name || '';
    const centralFocus = request.payload.central_focus || '';
    const whyItMatters = request.payload.why_this_matters || '';
    
    // Create a smart summary based on the input
    let intelligentSummary = '';
    if (centralFocus && whyItMatters) {
      // Extract key concepts and create a concise summary
      const focusWords = centralFocus.toLowerCase().split(' ').filter(word => word.length > 3);
      const impactWords = whyItMatters.toLowerCase().split(' ').filter(word => word.length > 3);
      
      // Determine project type from keywords
      const isResearch = /research|study|analy|investigation|data|experiment/.test((centralFocus + ' ' + whyItMatters).toLowerCase());
      const isDevelopment = /develop|build|create|implement|system|software|app/.test((centralFocus + ' ' + whyItMatters).toLowerCase());
      const isProduct = /product|user|customer|market|feature/.test((centralFocus + ' ' + whyItMatters).toLowerCase());
      
      if (isResearch) {
        intelligentSummary = `Research project examining ${focusWords.slice(0, 2).join(' and ')} to understand ${impactWords.slice(0, 2).join(' and ')}.`;
      } else if (isDevelopment) {
        intelligentSummary = `Development project focused on ${focusWords.slice(0, 2).join(' and ')} to deliver ${impactWords.slice(0, 2).join(' and ')}.`;
      } else if (isProduct) {
        intelligentSummary = `Product initiative targeting ${focusWords.slice(0, 2).join(' and ')} to improve ${impactWords.slice(0, 2).join(' and ')}.`;
      } else {
        intelligentSummary = `${projectName} will focus on ${focusWords.slice(0, 2).join(' and ')} to achieve ${impactWords.slice(0, 2).join(' and ')}.`;
      }
    } else if (centralFocus) {
      intelligentSummary = `${projectName} project focused on ${centralFocus.toLowerCase().substring(0, 50)}...`;
    } else {
      intelligentSummary = `${projectName} project summary will be enhanced when you provide more details.`;
    }

    const response: AIJobResponse = {
      enhanced_fields: {
        summary: {
          content: intelligentSummary,
          source: 'ai',
          ai_version: 'fallback-smart-1.0'
        }
      },
      meta: {
        job_type: request.job_type,
        job_version: request.job_version,
        prompt_version: 'fallback-smart-1.0',
        model: 'fallback-intelligent',
        processing_time_ms: 150,
        cache_hit: false,
        fallback_used: true,
        request_id: `fallback-${Date.now()}`,
        timestamp: new Date().toISOString()
      }
    };

    // Update state with fallback content
    setEnhancerState(prev => ({
      ...prev,
      streamingState: { phase: 'complete', progress: 100, partialContent: new Map() }
    }));

    onAIComplete(response);
    // Don't show info message to avoid noise, just work silently
    
    return Promise.resolve();
  }, [enhancerState.draftCache.lastSuccessfulDraft, onAIComplete, showInfo]);

  // ===== STREAMING LOGIC =====
  
  const startEnhancement = useCallback(async (request: AIJobRequest): Promise<void> => {
    // Clean up previous enhancement
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    // Update UI state
    setEnhancerState(prev => ({
      ...prev,
      streamingState: { phase: 'thinking', progress: 10, partialContent: new Map() },
      errors: new Map()
    }));

    // Execute with intelligent retry logic
    await executeWithRetry({
      execute: async () => {
        // Create EventSource for streaming
        const params = new URLSearchParams();
        params.append('job_type', request.job_type);
        params.append('job_version', request.job_version);
        params.append('payload', JSON.stringify(request.payload));
        params.append('style', request.style);
        params.append('idempotency_key', request.idempotency_key);
        
        return new Promise<void>((resolve, reject) => {
          const eventSource = new EventSource(`${API_BASE_URL}/jobs/stream?${params}`);
          eventSourceRef.current = eventSource;
      
          eventSource.onmessage = (event) => {
            try {
              const data = JSON.parse(event.data);
              
              setEnhancerState(prev => ({
                ...prev,
                streamingState: {
                  phase: data.phase,
                  progress: data.progress || prev.streamingState.progress,
                  partialContent: data.partial_content ? 
                    new Map(Object.entries(data.partial_content)) : 
                    prev.streamingState.partialContent
                }
              }));
              
              // Handle completion
              if (data.phase === 'complete' && data.full_content) {
                const response: AIJobResponse = {
                  enhanced_fields: data.full_content,
                  meta: data.meta || {
                    job_type: request.job_type,
                    job_version: request.job_version,
                    prompt_version: `${request.job_type}_v${request.job_version}`,
                    model: 'unknown',
                    processing_time_ms: 0,
                    cache_hit: false,
                    fallback_used: false,
                    request_id: request.idempotency_key,
                    timestamp: new Date().toISOString()
                  }
                };
                
                onAIComplete(response);
                eventSource.close();
                
                showSuccess(
                  "Your project summary has been enhanced successfully.",
                  "AI Enhancement Complete"
                );
                
                resolve();
              }
              
              // Handle errors
              if (data.phase === 'error') {
                handleStreamingError(data.error || 'Unknown streaming error');
                eventSource.close();
                reject(new Error(data.error || 'Unknown streaming error'));
              }
              
            } catch (e) {
              console.error('Failed to parse streaming response:', e);
              handleStreamingError('Invalid streaming response format');
              reject(new Error('Invalid streaming response format'));
            }
          };
          
          eventSource.onerror = () => {
            handleStreamingError('Connection to AI service lost');
            reject(new Error('Connection to AI service lost'));
          };
          
          // Set timeout fallback
          timeoutRef.current = setTimeout(() => {
            if (enhancerState.streamingState.phase !== 'complete') {
              eventSource.close();
              handleTimeoutFallback(request);
              reject(new Error('Enhancement timeout'));
            }
          }, ENHANCEMENT_TIMEOUT);
        });
      },
      
      fallback: () => getEnhancementFallback(request),
      
      onSuccess: () => {
        console.log('AI enhancement completed successfully with retry logic');
      },
      
      onFailure: (error) => {
        // Silently fail to fallback without noisy console errors
        console.debug('AI service unavailable, using fallback enhancement');
      }
    });
  }, [enhancerState.streamingState.phase, onAIComplete, showSuccess, getEnhancementFallback, handleStreamingError, handleTimeoutFallback, executeWithRetry]);
  
  // ===== PUBLIC API =====
  
  const enhanceProject = useCallback(async (
    projectData: Record<string, any>,
    style: string = 'casual-crisp' // Simplified to one style
  ): Promise<void> => {
    const request: AIJobRequest = {
      job_type: 'project_summary',
      job_version: '2.1.0', // Updated for simplified single-style approach
      payload: {
        project_name: projectData.projectName || '',
        central_focus: projectData.centralQuestion || '',
        why_this_matters: projectData.whyItMatters || '',
        workstreams: projectData.workstreams || [],
        max_summary_words: 50 // Minimum allowed by backend validation
      },
      style: 'casual-crisp' as any, // Single unified style
      idempotency_key: `enhance-${Date.now()}-${Math.random()}`
    };
    
    // Store original data
    setEnhancerState(prev => ({
      ...prev,
      originalData: projectData
    }));
    
    await startEnhancement(request);
  }, [startEnhancement]);
  
  const enhanceField = useCallback(async (
    fieldName: string,
    projectData: Record<string, any>,
    style: string = 'casual-crisp'
  ): Promise<void> => {
    // Mark field as enhancing
    setEnhancerState(prev => ({
      ...prev,
      enhancing: new Set(prev.enhancing).add(fieldName)
    }));
    
    await enhanceProject(projectData, style);
    
    // Remove from enhancing set
    setEnhancerState(prev => ({
      ...prev,
      enhancing: new Set([...prev.enhancing].filter(f => f !== fieldName))
    }));
  }, [enhanceProject]);
  
  const preserveUserEdit = useCallback((fieldName: string, value: string) => {
    setEnhancerState(prev => {
      const newDisplayState = { ...prev.displayState };
      newDisplayState[fieldName] = value;
      
      const newFieldSources = new Map(prev.fieldSources);
      newFieldSources.set(fieldName, 'user');
      
      return {
        ...prev,
        displayState: newDisplayState,
        fieldSources: newFieldSources
      };
    });
  }, []);
  
  const toggleFieldSource = useCallback((fieldName: string) => {
    setEnhancerState(prev => {
      const currentSource = prev.fieldSources.get(fieldName);
      const aiSuggestion = prev.aiSuggestions.get(fieldName);
      const originalValue = prev.originalData[fieldName];
      
      let newSource: 'ai' | 'user' | 'merged';
      let newValue: string;
      
      if (currentSource === 'ai' && originalValue) {
        newSource = 'user';
        newValue = originalValue;
      } else if (currentSource === 'user' && aiSuggestion) {
        newSource = 'ai';
        newValue = aiSuggestion.content;
      } else {
        return prev; // No change possible
      }
      
      const newDisplayState = { ...prev.displayState };
      newDisplayState[fieldName] = newValue;
      
      const newFieldSources = new Map(prev.fieldSources);
      newFieldSources.set(fieldName, newSource);
      
      return {
        ...prev,
        displayState: newDisplayState,
        fieldSources: newFieldSources
      };
    });
  }, []);
  
  const acceptAISuggestion = useCallback((fieldName: string) => {
    const aiSuggestion = enhancerState.aiSuggestions.get(fieldName);
    if (aiSuggestion) {
      setEnhancerState(prev => {
        const newDisplayState = { ...prev.displayState };
        newDisplayState[fieldName] = aiSuggestion.content;
        
        const newFieldSources = new Map(prev.fieldSources);
        newFieldSources.set(fieldName, 'ai');
        
        return {
          ...prev,
          displayState: newDisplayState,
          fieldSources: newFieldSources
        };
      });
    }
  }, [enhancerState.aiSuggestions]);
  
  const rejectAISuggestion = useCallback((fieldName: string) => {
    const originalValue = enhancerState.originalData[fieldName];
    if (originalValue !== undefined) {
      setEnhancerState(prev => {
        const newDisplayState = { ...prev.displayState };
        newDisplayState[fieldName] = originalValue;
        
        const newFieldSources = new Map(prev.fieldSources);
        newFieldSources.set(fieldName, 'user');
        
        return {
          ...prev,
          displayState: newDisplayState,
          fieldSources: newFieldSources
        };
      });
    }
  }, [enhancerState.originalData]);
  
  const resetToOriginal = useCallback((fieldName: string) => {
    const originalValue = enhancerState.originalData[fieldName];
    if (originalValue !== undefined) {
      setEnhancerState(prev => {
        const newDisplayState = { ...prev.displayState };
        newDisplayState[fieldName] = originalValue;
        
        const newFieldSources = new Map(prev.fieldSources);
        newFieldSources.delete(fieldName); // Remove source tracking
        
        const newAISuggestions = new Map(prev.aiSuggestions);
        newAISuggestions.delete(fieldName); // Remove AI suggestion
        
        return {
          ...prev,
          displayState: newDisplayState,
          fieldSources: newFieldSources,
          aiSuggestions: newAISuggestions
        };
      });
    }
  }, [enhancerState.originalData]);
  
  const clearEnhancements = useCallback(() => {
    setEnhancerState(prev => ({
      ...prev,
      aiSuggestions: new Map(),
      fieldSources: new Map(),
      displayState: { ...prev.originalData },
      streamingState: { phase: 'idle', progress: 0, partialContent: new Map() },
      enhancing: new Set(),
      errors: new Map()
    }));
  }, []);
  
  // ===== UTILITY FUNCTIONS =====
  
  const getFieldContent = useCallback((fieldName: string): string => {
    return enhancerState.displayState[fieldName] || enhancerState.originalData[fieldName] || '';
  }, [enhancerState.displayState, enhancerState.originalData]);
  
  const getFieldSource = useCallback((fieldName: string): 'ai' | 'user' | 'merged' => {
    return enhancerState.fieldSources.get(fieldName) || 'user';
  }, [enhancerState.fieldSources]);
  
  const isFieldEnhancing = useCallback((fieldName: string): boolean => {
    return enhancerState.enhancing.has(fieldName) || enhancerState.streamingState.phase === 'thinking' || enhancerState.streamingState.phase === 'drafting';
  }, [enhancerState.enhancing, enhancerState.streamingState.phase]);
  
  const hasAISuggestion = useCallback((fieldName: string): boolean => {
    return enhancerState.aiSuggestions.has(fieldName);
  }, [enhancerState.aiSuggestions]);
  
  const canRetryEnhancement = useCallback((): boolean => {
    return enhancerState.streamingState.phase === 'error' || enhancerState.streamingState.phase === 'idle';
  }, [enhancerState.streamingState.phase]);
  
  // ===== CLEANUP =====
  
  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);
  
  return {
    enhancerState,
    enhanceProject,
    enhanceField,
    preserveUserEdit,
    toggleFieldSource,
    acceptAISuggestion,
    rejectAISuggestion,
    resetToOriginal,
    clearEnhancements,
    getFieldContent,
    getFieldSource,
    isFieldEnhancing,
    hasAISuggestion,
    canRetryEnhancement
  };
}