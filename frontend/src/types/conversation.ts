/**
 * Conversation System Types
 * 
 * Type definitions for the conversation/chat system.
 * This provides proper types for future conversation component implementations.
 */

// Base conversation message
export interface ConversationMessage {
  id: string;
  content: string;
  role: 'user' | 'assistant' | 'system';
  timestamp: Date;
  metadata?: {
    confidence?: number;
    source?: string;
    citations?: string[];
  };
}

// Conversation stages for multi-step workflows
export type ConversationStage = 
  | 'discovery' 
  | 'planning' 
  | 'creation' 
  | 'review' 
  | 'completed';

// Configuration for conversation behavior
export interface ConversationConfig {
  mode: 'guided' | 'freeform' | 'structured';
  maxTurns?: number;
  enableStreaming?: boolean;
  showConfidence?: boolean;
  allowFileUpload?: boolean;
}

// Full conversation state
export interface ConversationState {
  id: string;
  stage: ConversationStage;
  messages: ConversationMessage[];
  isStreaming: boolean;
  isComplete: boolean;
  metadata?: {
    startedAt: Date;
    completedAt?: Date;
    totalTurns: number;
  };
}

// Analytics data for conversation performance
export interface ConversationAnalytics {
  messageCount: number;
  averageResponseTime: number;
  stageTransitions: {
    from: ConversationStage;
    to: ConversationStage;
    timestamp: Date;
  }[];
  completionRate: number;
}

// Hook return type for conversation management
export interface UseConversationReturn {
  state: ConversationState;
  sendMessage: (content: string) => Promise<void>;
  startConversation: (config?: ConversationConfig) => void;
  reset: () => void;
  analytics: ConversationAnalytics;
  isLoading: boolean;
  error: string | null;
}