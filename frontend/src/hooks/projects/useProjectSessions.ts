/**
 * useProjectSessions Hook
 * 
 * React hook for fetching all sessions for a parent project including all workstreams.
 */

import { useState, useEffect, useCallback, useMemo } from 'react';

// ===== TYPES =====

export interface ProjectSessionData {
  id: string;
  project_id: string;
  started_at: string;  // ISO datetime string
  ended_at: string;    // ISO datetime string
  duration_minutes: number;
  notes?: string;
  created_at: string;  // ISO datetime string
  
  // Additional fields from API
  project_name?: string;
  workstream_name?: string;
  parent_project_name?: string;
}

export interface UseProjectSessionsOptions {
  limit?: number;
  autoFetch?: boolean;
}

export interface UseProjectSessionsReturn {
  sessions: ProjectSessionData[];
  loading: boolean;
  error: string | null;
  
  // Actions
  fetchSessions: () => Promise<void>;
  refresh: () => Promise<void>;
  
  // Computed values
  totalSessions: number;
  totalHours: number;
  hasData: boolean;
}

// ===== HOOK IMPLEMENTATION =====

export function useProjectSessions(
  projectId: string | null,
  workstreamIds: string[] = [],
  options: UseProjectSessionsOptions = {}
): UseProjectSessionsReturn {
  const {
    limit = 100,
    autoFetch = true
  } = options;
  
  // Memoize workstreamIds to prevent infinite re-renders
  const memoizedWorkstreamIds = useMemo(() => workstreamIds, [workstreamIds.join(',')])

  // State
  const [sessions, setSessions] = useState<ProjectSessionData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch function - fetches sessions for parent project and all its workstreams
  const fetchSessions = useCallback(async () => {
    if (!projectId) {
      setSessions([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8888';
      const allSessions: ProjectSessionData[] = [];
      
      // Fetch sessions for each workstream
      const projectIds = [projectId, ...memoizedWorkstreamIds];
      
      for (const id of projectIds) {
        try {
          const response = await fetch(
            `${apiUrl}/v2/projects/${id}/sessions?limit=${limit}`,
            {
              method: 'GET',
              headers: {
                'Content-Type': 'application/json',
              },
            }
          );

          if (response.ok) {
            const sessionData: ProjectSessionData[] = await response.json();
            allSessions.push(...(sessionData || []));
          }
        } catch (err) {
          console.warn(`Failed to fetch sessions for ${id}:`, err);
        }
      }
      
      // Sort sessions by start time (most recent first)
      allSessions.sort((a, b) => 
        new Date(b.started_at).getTime() - new Date(a.started_at).getTime()
      );
      
      setSessions(allSessions);
      setError(null);
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch sessions';
      setError(errorMessage);
      console.error('Error fetching project sessions:', err);
    } finally {
      setLoading(false);
    }
  }, [projectId, memoizedWorkstreamIds, limit]);

  // Refresh function (alias for fetchSessions)
  const refresh = useCallback(() => fetchSessions(), [fetchSessions]);

  // Auto-fetch on mount and when projectId changes
  useEffect(() => {
    if (autoFetch && projectId) {
      fetchSessions();
    }
  }, [fetchSessions, autoFetch, projectId]);

  // Computed values
  const totalSessions = sessions.length;
  const totalHours = sessions.reduce((total, session) => 
    total + (session.duration_minutes || 0), 0
  ) / 60;
  const hasData = sessions.length > 0;

  // If no projectId provided, return empty state
  if (!projectId) {
    return {
      sessions: [],
      loading: false,
      error: null,
      fetchSessions: async () => {},
      refresh: async () => {},
      totalSessions: 0,
      totalHours: 0,
      hasData: false,
    };
  }

  return {
    sessions,
    loading,
    error,
    fetchSessions,
    refresh,
    totalSessions,
    totalHours,
    hasData,
  };
}

// ===== UTILITY FUNCTIONS =====

/**
 * Format session duration for display
 */
export function formatSessionDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

/**
 * Format session date for display
 */
export function formatSessionDate(dateStr: string): { date: string; time: string } {
  const date = new Date(dateStr);
  return {
    date: date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    }),
    time: date.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit' 
    })
  };
}