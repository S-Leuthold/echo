/**
 * useWorkstreamSessions Hook
 * 
 * React hook for fetching and managing sessions for a specific workstream.
 * Provides loading states, error handling, and automatic retries.
 */

import { useState, useEffect, useCallback } from 'react';

// ===== TYPES =====

export interface SessionData {
  id: string;
  project_id: string;
  started_at: string;  // ISO datetime string
  ended_at: string;    // ISO datetime string
  duration_minutes: number;
  notes?: string;
  created_at: string;  // ISO datetime string
  
  // Optional enhanced fields for UI display
  project_name?: string;
  workstream_name?: string;
  parent_project_name?: string;
}

export interface UseWorkstreamSessionsOptions {
  limit?: number;
  autoFetch?: boolean;
  refreshInterval?: number; // in milliseconds, 0 to disable
}

export interface UseWorkstreamSessionsReturn {
  sessions: SessionData[];
  loading: boolean;
  error: string | null;
  lastFetched: Date | null;
  
  // Actions
  fetchSessions: () => Promise<void>;
  refresh: () => Promise<void>;
  clearError: () => void;
  
  // Computed values
  totalSessions: number;
  hasData: boolean;
}

// ===== HOOK IMPLEMENTATION =====

export function useWorkstreamSessions(
  workstreamId: string | null,
  options: UseWorkstreamSessionsOptions = {}
): UseWorkstreamSessionsReturn {
  const {
    limit = 50,
    autoFetch = true,
    refreshInterval = 0
  } = options;

  // State
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);

  // Fetch function
  const fetchSessions = useCallback(async () => {
    if (!workstreamId) {
      setSessions([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8888';
      const response = await fetch(
        `${apiUrl}/v2/projects/${workstreamId}/sessions?limit=${limit}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || `HTTP ${response.status}: ${response.statusText}`);
      }

      const sessionData: SessionData[] = await response.json();
      
      setSessions(sessionData || []);
      setLastFetched(new Date());
      setError(null);
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch sessions';
      setError(errorMessage);
      console.error('Error fetching workstream sessions:', err);
    } finally {
      setLoading(false);
    }
  }, [workstreamId, limit]);

  // Refresh function (alias for fetchSessions)
  const refresh = useCallback(() => fetchSessions(), [fetchSessions]);

  // Clear error function
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Auto-fetch on mount and when workstreamId changes
  useEffect(() => {
    if (autoFetch) {
      fetchSessions();
    }
  }, [fetchSessions, autoFetch]);

  // Set up refresh interval if specified
  useEffect(() => {
    if (refreshInterval > 0 && workstreamId) {
      const intervalId = setInterval(() => {
        fetchSessions();
      }, refreshInterval);

      return () => clearInterval(intervalId);
    }
  }, [fetchSessions, refreshInterval, workstreamId]);

  // Computed values
  const totalSessions = sessions.length;
  const hasData = sessions.length > 0;

  // If no workstreamId provided, return empty state
  if (!workstreamId) {
    return {
      sessions: [],
      loading: false,
      error: null,
      lastFetched: null,
      fetchSessions: async () => {},
      refresh: async () => {},
      clearError: () => {},
      totalSessions: 0,
      hasData: false,
    };
  }

  return {
    sessions,
    loading,
    error,
    lastFetched,
    fetchSessions,
    refresh,
    clearError,
    totalSessions,
    hasData,
  };
}

// ===== UTILITY FUNCTIONS =====

/**
 * Get the total hours from a list of sessions
 */
export function getTotalHours(sessions: SessionData[]): number {
  return sessions.reduce((total, session) => total + (session.duration_minutes || 0), 0) / 60;
}

/**
 * Get sessions from the current week
 */
export function getSessionsThisWeek(sessions: SessionData[]): SessionData[] {
  const now = new Date();
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  
  return sessions.filter(session => {
    const sessionDate = new Date(session.started_at);
    return sessionDate >= startOfWeek;
  });
}

/**
 * Get the most recent session
 */
export function getMostRecentSession(sessions: SessionData[]): SessionData | null {
  if (sessions.length === 0) return null;
  
  return sessions.reduce((most, current) => {
    const mostDate = new Date(most.started_at);
    const currentDate = new Date(current.started_at);
    return currentDate > mostDate ? current : most;
  });
}

/**
 * Calculate average session duration in minutes
 */
export function getAverageSessionDuration(sessions: SessionData[]): number {
  if (sessions.length === 0) return 0;
  
  const totalMinutes = sessions.reduce((total, session) => total + (session.duration_minutes || 0), 0);
  return totalMinutes / sessions.length;
}