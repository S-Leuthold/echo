/**
 * useDraftManagement Hook - Enhanced Draft Management with Auto-save
 * 
 * Provides comprehensive draft management with auto-save, versioning,
 * conflict resolution, and restoration capabilities.
 * 
 * Part of Phase 4A improvement plan for enhanced draft management.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { draftManager, type DraftVersion, type DraftConflictResolution } from '@/utils/draftManager';

export interface DraftState {
  currentDraft: DraftVersion | null;
  availableVersions: DraftVersion[];
  isDirty: boolean;
  lastSaved: Date | null;
  autoSaveEnabled: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface DraftRestoreOptions {
  versionId?: string;
  autoResolveConflicts?: boolean;
  mergeStrategy?: 'prefer_draft' | 'prefer_current' | 'manual';
}

export interface UseDraftManagementReturn {
  // State
  draftState: DraftState;
  
  // Actions
  saveDraft: (data: Record<string, any>, source?: 'manual' | 'auto' | 'error') => Promise<string>;
  loadDraft: (draftKey: string, options?: DraftRestoreOptions) => Promise<DraftVersion | null>;
  deleteDraft: (draftKey: string, versionId?: string) => Promise<boolean>;
  restoreDraft: (draft: DraftVersion, currentData: Record<string, any>) => Promise<DraftConflictResolution>;
  
  // Auto-save control
  enableAutoSave: (interval?: number) => void;
  disableAutoSave: () => void;
  triggerManualSave: (data: Record<string, any>) => Promise<string>;
  
  // Versioning
  getDraftHistory: (draftKey: string) => DraftVersion[];
  compareWithCurrent: (draftVersion: DraftVersion, currentData: Record<string, any>) => DraftConflictResolution;
  
  // Utilities
  clearDrafts: () => Promise<number>;
  exportDrafts: () => string;
  importDrafts: (jsonData: string) => Promise<{ success: number; errors: number }>;
  getDraftStats: () => any;
  
  // Events
  onDraftSaved?: (versionId: string) => void;
  onDraftLoaded?: (draft: DraftVersion) => void;
  onAutoSave?: (versionId: string) => void;
  onError?: (error: Error) => void;
}

export interface UseDraftManagementConfig {
  draftKey: string;
  autoSaveInterval?: number;
  enableAutoSave?: boolean;
  trackChanges?: boolean;
  onDraftSaved?: (versionId: string) => void;
  onDraftLoaded?: (draft: DraftVersion) => void;
  onAutoSave?: (versionId: string) => void;
  onError?: (error: Error) => void;
}

const DEFAULT_AUTO_SAVE_INTERVAL = 30000; // 30 seconds

export function useDraftManagement(config: UseDraftManagementConfig): UseDraftManagementReturn {
  const {
    draftKey,
    autoSaveInterval = DEFAULT_AUTO_SAVE_INTERVAL,
    enableAutoSave: initialAutoSave = true,
    trackChanges = true,
  } = config;

  // State
  const [draftState, setDraftState] = useState<DraftState>({
    currentDraft: null,
    availableVersions: [],
    isDirty: false,
    lastSaved: null,
    autoSaveEnabled: initialAutoSave,
    isLoading: false,
    error: null,
  });

  // Refs for auto-save
  const autoSaveIntervalRef = useRef<NodeJS.Timeout>();
  const pendingDataRef = useRef<Record<string, any> | null>(null);
  const lastDataChecksumRef = useRef<string>('');

  // Generate simple checksum for change detection
  const generateChecksum = useCallback((data: Record<string, any>): string => {
    const jsonString = JSON.stringify(data, Object.keys(data).sort());
    let hash = 0;
    for (let i = 0; i < jsonString.length; i++) {
      const char = jsonString.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }, []);

  // Check if data has changed
  const hasDataChanged = useCallback((data: Record<string, any>): boolean => {
    const currentChecksum = generateChecksum(data);
    const hasChanged = currentChecksum !== lastDataChecksumRef.current;
    lastDataChecksumRef.current = currentChecksum;
    return hasChanged;
  }, [generateChecksum]);

  // Update draft state
  const updateDraftState = useCallback((updates: Partial<DraftState>) => {
    setDraftState(prev => ({ ...prev, ...updates }));
  }, []);

  // Handle errors
  const handleError = useCallback((error: Error) => {
    console.error('Draft management error:', error);
    updateDraftState({ error: error.message, isLoading: false });
    config.onError?.(error);
  }, [config, updateDraftState]);

  // Save draft
  const saveDraft = useCallback(async (
    data: Record<string, any>, 
    source: 'manual' | 'auto' | 'error' = 'manual'
  ): Promise<string> => {
    try {
      updateDraftState({ isLoading: true, error: null });

      // Check if data has actually changed for auto-saves
      if (source === 'auto' && !hasDataChanged(data)) {
        updateDraftState({ isLoading: false });
        return draftState.currentDraft?.id || '';
      }

      const versionId = draftManager.saveDraft(draftKey, data, source);
      const savedDraft = draftManager.loadDraftVersion(draftKey, versionId);

      if (!savedDraft) {
        throw new Error('Failed to load saved draft');
      }

      const availableVersions = draftManager.getDraftHistory(draftKey);

      updateDraftState({
        currentDraft: savedDraft,
        availableVersions,
        lastSaved: new Date(),
        isDirty: false,
        isLoading: false,
        error: null,
      });

      // Call appropriate callback
      if (source === 'auto') {
        config.onAutoSave?.(versionId);
      } else {
        config.onDraftSaved?.(versionId);
      }

      return versionId;
    } catch (error) {
      handleError(error as Error);
      throw error;
    }
  }, [draftKey, draftState.currentDraft, hasDataChanged, updateDraftState, handleError, config]);

  // Load draft
  const loadDraft = useCallback(async (
    key: string, 
    options: DraftRestoreOptions = {}
  ): Promise<DraftVersion | null> => {
    try {
      updateDraftState({ isLoading: true, error: null });

      let draft: DraftVersion | null;

      if (options.versionId) {
        draft = draftManager.loadDraftVersion(key, options.versionId);
      } else {
        draft = draftManager.loadLatestDraft(key);
      }

      if (draft) {
        const availableVersions = draftManager.getDraftHistory(key);
        
        updateDraftState({
          currentDraft: draft,
          availableVersions,
          isLoading: false,
          error: null,
        });

        config.onDraftLoaded?.(draft);
      } else {
        updateDraftState({ isLoading: false });
      }

      return draft;
    } catch (error) {
      handleError(error as Error);
      return null;
    }
  }, [updateDraftState, handleError, config]);

  // Delete draft
  const deleteDraft = useCallback(async (
    key: string, 
    versionId?: string
  ): Promise<boolean> => {
    try {
      updateDraftState({ isLoading: true, error: null });

      let success: boolean;
      if (versionId) {
        success = draftManager.deleteDraftVersion(key, versionId);
      } else {
        success = draftManager.deleteDraft(key);
      }

      if (success && key === draftKey) {
        // If we deleted the current draft, update state
        const remainingVersions = draftManager.getDraftHistory(key);
        const latestDraft = remainingVersions.length > 0 ? remainingVersions[remainingVersions.length - 1] : null;

        updateDraftState({
          currentDraft: latestDraft,
          availableVersions: remainingVersions,
          isLoading: false,
          error: null,
        });
      } else {
        updateDraftState({ isLoading: false });
      }

      return success;
    } catch (error) {
      handleError(error as Error);
      return false;
    }
  }, [draftKey, updateDraftState, handleError]);

  // Restore draft with conflict resolution
  const restoreDraft = useCallback(async (
    draft: DraftVersion, 
    currentData: Record<string, any>
  ): Promise<DraftConflictResolution> => {
    try {
      const resolution = draftManager.compareVersions(currentData, draft);
      return resolution;
    } catch (error) {
      handleError(error as Error);
      throw error;
    }
  }, [handleError]);

  // Auto-save functionality
  const performAutoSave = useCallback(async () => {
    if (pendingDataRef.current && draftState.autoSaveEnabled) {
      try {
        await saveDraft(pendingDataRef.current, 'auto');
      } catch (error) {
        console.warn('Auto-save failed:', error);
      }
    }
  }, [saveDraft, draftState.autoSaveEnabled]);

  // Enable auto-save
  const enableAutoSave = useCallback((interval: number = autoSaveInterval) => {
    if (autoSaveIntervalRef.current) {
      clearInterval(autoSaveIntervalRef.current);
    }

    updateDraftState({ autoSaveEnabled: true });

    autoSaveIntervalRef.current = setInterval(performAutoSave, interval);
  }, [autoSaveInterval, performAutoSave, updateDraftState]);

  // Disable auto-save
  const disableAutoSave = useCallback(() => {
    if (autoSaveIntervalRef.current) {
      clearInterval(autoSaveIntervalRef.current);
      autoSaveIntervalRef.current = undefined;
    }
    updateDraftState({ autoSaveEnabled: false });
  }, [updateDraftState]);

  // Trigger manual save
  const triggerManualSave = useCallback(async (data: Record<string, any>): Promise<string> => {
    pendingDataRef.current = data;
    
    if (trackChanges) {
      const hasChanged = hasDataChanged(data);
      updateDraftState({ isDirty: hasChanged });
      
      if (!hasChanged) {
        return draftState.currentDraft?.id || '';
      }
    }

    return saveDraft(data, 'manual');
  }, [trackChanges, hasDataChanged, updateDraftState, saveDraft, draftState.currentDraft]);

  // Get draft history
  const getDraftHistory = useCallback((key: string): DraftVersion[] => {
    return draftManager.getDraftHistory(key);
  }, []);

  // Compare with current data
  const compareWithCurrent = useCallback((
    draftVersion: DraftVersion, 
    currentData: Record<string, any>
  ): DraftConflictResolution => {
    return draftManager.compareVersions(currentData, draftVersion);
  }, []);

  // Clear all drafts
  const clearDrafts = useCallback(async (): Promise<number> => {
    try {
      updateDraftState({ isLoading: true, error: null });
      
      const stats = draftManager.cleanup();
      
      updateDraftState({
        currentDraft: null,
        availableVersions: [],
        lastSaved: null,
        isDirty: false,
        isLoading: false,
        error: null,
      });

      return stats.totalDrafts;
    } catch (error) {
      handleError(error as Error);
      return 0;
    }
  }, [updateDraftState, handleError]);

  // Export drafts
  const exportDrafts = useCallback((): string => {
    return draftManager.exportDrafts();
  }, []);

  // Import drafts
  const importDrafts = useCallback(async (jsonData: string): Promise<{ success: number; errors: number }> => {
    try {
      updateDraftState({ isLoading: true, error: null });
      
      const result = draftManager.importDrafts(jsonData);
      
      // Refresh current draft state
      const currentDraft = draftManager.loadLatestDraft(draftKey);
      const availableVersions = draftManager.getDraftHistory(draftKey);
      
      updateDraftState({
        currentDraft,
        availableVersions,
        isLoading: false,
        error: null,
      });

      return result;
    } catch (error) {
      handleError(error as Error);
      return { success: 0, errors: 1 };
    }
  }, [draftKey, updateDraftState, handleError]);

  // Get draft statistics
  const getDraftStats = useCallback(() => {
    return draftManager.getStats();
  }, []);

  // Set up data tracking for auto-save
  const trackData = useCallback((data: Record<string, any>) => {
    pendingDataRef.current = data;
    
    if (trackChanges) {
      const hasChanged = hasDataChanged(data);
      updateDraftState({ isDirty: hasChanged });
    }
  }, [trackChanges, hasDataChanged, updateDraftState]);

  // Initialize auto-save on mount
  useEffect(() => {
    if (initialAutoSave) {
      enableAutoSave();
    }

    // Load existing draft
    loadDraft(draftKey);

    return () => {
      if (autoSaveIntervalRef.current) {
        clearInterval(autoSaveIntervalRef.current);
      }
    };
  }, [draftKey, initialAutoSave, enableAutoSave, loadDraft]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (autoSaveIntervalRef.current) {
        clearInterval(autoSaveIntervalRef.current);
      }
    };
  }, []);

  return {
    // State
    draftState,
    
    // Actions
    saveDraft,
    loadDraft,
    deleteDraft,
    restoreDraft,
    
    // Auto-save control
    enableAutoSave,
    disableAutoSave,
    triggerManualSave,
    
    // Versioning
    getDraftHistory,
    compareWithCurrent,
    
    // Utilities
    clearDrafts,
    exportDrafts,
    importDrafts,
    getDraftStats,
    
    // Events (passed through from config)
    onDraftSaved: config.onDraftSaved,
    onDraftLoaded: config.onDraftLoaded,
    onAutoSave: config.onAutoSave,
    onError: config.onError,
  };
}

// Utility hook for simple draft operations
export function useSimpleDraft(draftKey: string) {
  return useDraftManagement({
    draftKey,
    enableAutoSave: true,
    trackChanges: true,
  });
}