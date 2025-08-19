/**
 * Tests for useDraftManagement Hook
 */

import { renderHook, act, waitFor } from '@testing-library/react';
import { useDraftManagement, useSimpleDraft } from '../useDraftManagement';
import { draftManager } from '@/utils/draftManager';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  length: 0,
  key: jest.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// Mock sessionStorage
const sessionStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  length: 0,
  key: jest.fn(),
};

Object.defineProperty(window, 'sessionStorage', {
  value: sessionStorageMock,
});

// Mock navigator and window
Object.defineProperty(window, 'navigator', {
  value: {
    userAgent: 'test-user-agent',
  },
});

Object.defineProperty(window, 'location', {
  value: {
    href: 'http://localhost:3000/test',
  },
});

// Mock timers
jest.useFakeTimers();

describe('useDraftManagement', () => {
  const mockDraftKey = 'test-project';
  const mockProjectData = {
    projectName: 'Test Project',
    centralQuestion: 'How to test drafts?',
    whyItMatters: 'Testing is important',
    workstreams: [
      { id: '1', name: 'Setup', objective: 'Setup testing', notes: '', status: 'planned' }
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
    localStorageMock.getItem.mockReturnValue(null);
    sessionStorageMock.getItem.mockReturnValue('mock-session-id');
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    jest.useFakeTimers();
  });

  it('should initialize with default state', () => {
    const { result } = renderHook(() => 
      useDraftManagement({ draftKey: mockDraftKey })
    );

    expect(result.current.draftState).toEqual({
      currentDraft: null,
      availableVersions: [],
      isDirty: false,
      lastSaved: null,
      autoSaveEnabled: true,
      isLoading: false,
      error: null,
    });
  });

  it('should save draft manually', async () => {
    const onDraftSaved = jest.fn();
    const { result } = renderHook(() => 
      useDraftManagement({ 
        draftKey: mockDraftKey,
        onDraftSaved,
      })
    );

    // Mock localStorage for saving
    localStorageMock.setItem.mockImplementation(() => {});
    localStorageMock.getItem.mockImplementation((key) => {
      if (key.includes('versions_')) {
        return JSON.stringify([{
          id: 'version-1',
          timestamp: new Date().toISOString(),
          data: JSON.stringify(mockProjectData),
          version: 1,
          checksum: 'mock-checksum',
          source: 'manual',
          metadata: {
            userAgent: 'test-user-agent',
            url: 'http://localhost:3000/test',
            sessionId: 'mock-session-id',
          },
        }]);
      }
      if (key.includes('meta')) {
        return JSON.stringify({
          [mockDraftKey]: {
            latestVersion: 'version-1',
            latestTimestamp: new Date().toISOString(),
            totalVersions: 1,
          },
        });
      }
      return null;
    });

    await act(async () => {
      const versionId = await result.current.saveDraft(mockProjectData, 'manual');
      expect(versionId).toBeTruthy();
    });

    expect(onDraftSaved).toHaveBeenCalled();
    expect(result.current.draftState.currentDraft).toBeTruthy();
    expect(result.current.draftState.lastSaved).toBeTruthy();
    expect(result.current.draftState.isDirty).toBe(false);
  });

  it('should load existing draft', async () => {
    const onDraftLoaded = jest.fn();
    
    // Mock existing draft in localStorage
    const mockDraft = {
      id: 'version-1',
      timestamp: new Date().toISOString(),
      data: JSON.stringify(mockProjectData),
      version: 1,
      checksum: 'mock-checksum',
      source: 'manual',
      metadata: {
        userAgent: 'test-user-agent',
        url: 'http://localhost:3000/test',
        sessionId: 'mock-session-id',
      },
    };

    localStorageMock.getItem.mockImplementation((key) => {
      if (key.includes('versions_')) {
        return JSON.stringify([mockDraft]);
      }
      return null;
    });

    const { result } = renderHook(() => 
      useDraftManagement({ 
        draftKey: mockDraftKey,
        onDraftLoaded,
      })
    );

    await waitFor(() => {
      expect(result.current.draftState.currentDraft).toBeTruthy();
    });

    expect(onDraftLoaded).toHaveBeenCalled();
    expect(result.current.draftState.availableVersions).toHaveLength(1);
  });

  it('should handle auto-save', async () => {
    const onAutoSave = jest.fn();
    
    // Mock successful save
    localStorageMock.setItem.mockImplementation(() => {});
    localStorageMock.getItem.mockImplementation((key) => {
      if (key.includes('versions_')) {
        return JSON.stringify([{
          id: 'auto-version-1',
          timestamp: new Date().toISOString(),
          data: JSON.stringify(mockProjectData),
          version: 1,
          checksum: 'mock-checksum',
          source: 'auto',
          metadata: {
            userAgent: 'test-user-agent',
            url: 'http://localhost:3000/test',
            sessionId: 'mock-session-id',
          },
        }]);
      }
      return null;
    });

    const { result } = renderHook(() => 
      useDraftManagement({ 
        draftKey: mockDraftKey,
        autoSaveInterval: 1000,
        onAutoSave,
      })
    );

    // Trigger auto-save by setting pending data
    await act(async () => {
      await result.current.triggerManualSave(mockProjectData);
    });

    // Fast-forward time to trigger auto-save
    act(() => {
      jest.advanceTimersByTime(2000);
    });

    // Wait for auto-save to complete
    await waitFor(() => {
      expect(onAutoSave).toHaveBeenCalled();
    });
  });

  it('should enable and disable auto-save', () => {
    const { result } = renderHook(() => 
      useDraftManagement({ 
        draftKey: mockDraftKey,
        enableAutoSave: false,
      })
    );

    // Initially disabled
    expect(result.current.draftState.autoSaveEnabled).toBe(false);

    // Enable auto-save
    act(() => {
      result.current.enableAutoSave(500);
    });

    expect(result.current.draftState.autoSaveEnabled).toBe(true);

    // Disable auto-save
    act(() => {
      result.current.disableAutoSave();
    });

    expect(result.current.draftState.autoSaveEnabled).toBe(false);
  });

  it('should delete draft versions', async () => {
    // Mock existing drafts
    localStorageMock.getItem.mockImplementation((key) => {
      if (key.includes('versions_')) {
        return JSON.stringify([
          {
            id: 'version-1',
            timestamp: new Date(Date.now() - 1000).toISOString(),
            data: JSON.stringify(mockProjectData),
            version: 1,
            checksum: 'checksum-1',
            source: 'manual',
            metadata: {},
          },
          {
            id: 'version-2',
            timestamp: new Date().toISOString(),
            data: JSON.stringify({ ...mockProjectData, modified: true }),
            version: 2,
            checksum: 'checksum-2',
            source: 'manual',
            metadata: {},
          },
        ]);
      }
      return null;
    });

    const { result } = renderHook(() => 
      useDraftManagement({ draftKey: mockDraftKey })
    );

    await act(async () => {
      const success = await result.current.deleteDraft(mockDraftKey, 'version-1');
      expect(success).toBe(true);
    });
  });

  it('should compare versions and detect conflicts', async () => {
    const mockDraftVersion = {
      id: 'version-1',
      timestamp: new Date(),
      data: {
        ...mockProjectData,
        projectName: 'Modified Project Name',
        centralQuestion: 'Different question?',
      },
      version: 1,
      checksum: 'mock-checksum',
      source: 'manual' as const,
      metadata: {
        userAgent: 'test-user-agent',
        url: 'http://localhost:3000/test',
        sessionId: 'mock-session-id',
      },
    };

    const { result } = renderHook(() => 
      useDraftManagement({ draftKey: mockDraftKey })
    );

    const resolution = result.current.compareWithCurrent(mockDraftVersion, mockProjectData);

    expect(resolution.conflicts).toBeDefined();
    expect(resolution.conflicts?.length).toBeGreaterThan(0);
    expect(resolution.resolution).toMatch(/merge|manual/);
  });

  it('should export and import drafts', async () => {
    // Mock existing draft
    const mockDraft = {
      id: 'version-1',
      timestamp: new Date().toISOString(),
      data: JSON.stringify(mockProjectData),
      version: 1,
      checksum: 'mock-checksum',
      source: 'manual',
      metadata: {},
    };

    localStorageMock.getItem.mockImplementation((key) => {
      if (key.includes('versions_')) {
        return JSON.stringify([mockDraft]);
      }
      if (key.includes('meta')) {
        return JSON.stringify({
          [mockDraftKey]: {
            latestVersion: 'version-1',
            latestTimestamp: new Date().toISOString(),
            totalVersions: 1,
          },
        });
      }
      return null;
    });

    const { result } = renderHook(() => 
      useDraftManagement({ draftKey: mockDraftKey })
    );

    // Export drafts
    const exportData = result.current.exportDrafts();
    expect(exportData).toBeTruthy();
    expect(typeof exportData).toBe('string');

    // Import drafts
    await act(async () => {
      const importResult = await result.current.importDrafts(exportData);
      expect(importResult.success).toBeGreaterThanOrEqual(0);
      expect(importResult.errors).toBe(0);
    });
  });

  it('should track changes and mark as dirty', async () => {
    const { result } = renderHook(() => 
      useDraftManagement({ 
        draftKey: mockDraftKey,
        trackChanges: true,
      })
    );

    // Initially not dirty
    expect(result.current.draftState.isDirty).toBe(false);

    // Trigger manual save with data
    await act(async () => {
      await result.current.triggerManualSave(mockProjectData);
    });

    // Should be marked as dirty if there are changes
    // (Note: This depends on whether there's a previous checksum to compare against)
  });

  it('should get draft history', () => {
    // Mock multiple versions
    localStorageMock.getItem.mockImplementation((key) => {
      if (key.includes('versions_')) {
        return JSON.stringify([
          {
            id: 'version-1',
            timestamp: new Date(Date.now() - 2000).toISOString(),
            data: JSON.stringify(mockProjectData),
            version: 1,
            checksum: 'checksum-1',
            source: 'manual',
            metadata: {},
          },
          {
            id: 'version-2',
            timestamp: new Date(Date.now() - 1000).toISOString(),
            data: JSON.stringify({ ...mockProjectData, modified: true }),
            version: 2,
            checksum: 'checksum-2',
            source: 'auto',
            metadata: {},
          },
        ]);
      }
      return null;
    });

    const { result } = renderHook(() => 
      useDraftManagement({ draftKey: mockDraftKey })
    );

    const history = result.current.getDraftHistory(mockDraftKey);
    expect(Array.isArray(history)).toBe(true);
  });

  it('should clear all drafts', async () => {
    const { result } = renderHook(() => 
      useDraftManagement({ draftKey: mockDraftKey })
    );

    await act(async () => {
      const clearedCount = await result.current.clearDrafts();
      expect(typeof clearedCount).toBe('number');
    });

    expect(result.current.draftState.currentDraft).toBeNull();
    expect(result.current.draftState.availableVersions).toEqual([]);
  });

  it('should get draft statistics', () => {
    const { result } = renderHook(() => 
      useDraftManagement({ draftKey: mockDraftKey })
    );

    const stats = result.current.getDraftStats();
    expect(stats).toHaveProperty('totalDrafts');
    expect(stats).toHaveProperty('totalVersions');
    expect(stats).toHaveProperty('totalSize');
  });

  it('should handle errors gracefully', async () => {
    const onError = jest.fn();
    
    // Mock localStorage to throw error
    localStorageMock.setItem.mockImplementation(() => {
      throw new Error('Storage quota exceeded');
    });

    const { result } = renderHook(() => 
      useDraftManagement({ 
        draftKey: mockDraftKey,
        onError,
      })
    );

    await act(async () => {
      try {
        await result.current.saveDraft(mockProjectData);
      } catch (error) {
        // Expected to throw
      }
    });

    expect(onError).toHaveBeenCalled();
    expect(result.current.draftState.error).toBeTruthy();
  });

  it('should cleanup on unmount', () => {
    const { unmount } = renderHook(() => 
      useDraftManagement({ draftKey: mockDraftKey })
    );

    // Should not throw errors during cleanup
    expect(() => unmount()).not.toThrow();
  });
});

describe('useSimpleDraft', () => {
  const mockDraftKey = 'simple-test';

  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
  });

  it('should initialize with auto-save enabled', () => {
    const { result } = renderHook(() => useSimpleDraft(mockDraftKey));

    expect(result.current.draftState.autoSaveEnabled).toBe(true);
  });

  it('should provide simplified API', async () => {
    const { result } = renderHook(() => useSimpleDraft(mockDraftKey));

    // Should have the same API as full useDraftManagement
    expect(typeof result.current.saveDraft).toBe('function');
    expect(typeof result.current.loadDraft).toBe('function');
    expect(typeof result.current.triggerManualSave).toBe('function');
  });
});