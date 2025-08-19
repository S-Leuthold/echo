/**
 * useWorkstreamAnalytics Hook
 * 
 * React hook for fetching workstream analytics data including hours, sessions,
 * and activity metrics for the current and previous weeks.
 */

import { useState, useEffect, useCallback } from 'react';

// ===== TYPES =====

export interface WorkstreamAnalytics {
  workstream_id: string;
  workstream_name: string;
  total_hours: number;
  total_session_count: number;
  average_session_duration_minutes: number;
  last_active_date?: string;  // ISO date string
  hours_this_week: number;
  sessions_this_week: number;
  hours_last_week: number;
  sessions_last_week: number;
}

export interface UseWorkstreamAnalyticsOptions {
  autoFetch?: boolean;
  refreshInterval?: number; // in milliseconds, 0 to disable
  onError?: (error: string) => void;
}

export interface UseWorkstreamAnalyticsReturn {
  analytics: WorkstreamAnalytics | null;
  loading: boolean;
  error: string | null;
  lastFetched: Date | null;
  
  // Actions
  fetchAnalytics: () => Promise<void>;
  refresh: () => Promise<void>;
  clearError: () => void;
  
  // Computed values
  hasData: boolean;
  isActive: boolean; // Has activity in the last 30 days
  weeklyTrend: 'up' | 'down' | 'stable' | 'no-data';
  averageHoursPerSession: number;
}

// ===== HOOK IMPLEMENTATION =====

export function useWorkstreamAnalytics(
  workstreamId: string | null,
  options: UseWorkstreamAnalyticsOptions = {}
): UseWorkstreamAnalyticsReturn {
  const {
    autoFetch = true,
    refreshInterval = 0,
    onError
  } = options;

  // State
  const [analytics, setAnalytics] = useState<WorkstreamAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);

  // Fetch function
  const fetchAnalytics = useCallback(async () => {
    if (!workstreamId) {
      setAnalytics(null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8888';
      const response = await fetch(
        `${apiUrl}/v2/workstreams/${workstreamId}/analytics`,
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

      const analyticsData: WorkstreamAnalytics = await response.json();
      
      setAnalytics(analyticsData);
      setLastFetched(new Date());
      setError(null);
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch analytics';
      setError(errorMessage);
      
      if (onError) {
        onError(errorMessage);
      }
      
      console.error('Error fetching workstream analytics:', err);
    } finally {
      setLoading(false);
    }
  }, [workstreamId, onError]);

  // Refresh function (alias for fetchAnalytics)
  const refresh = useCallback(() => fetchAnalytics(), [fetchAnalytics]);

  // Clear error function
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Auto-fetch on mount and when workstreamId changes
  useEffect(() => {
    if (autoFetch) {
      fetchAnalytics();
    }
  }, [fetchAnalytics, autoFetch]);

  // Set up refresh interval if specified
  useEffect(() => {
    if (refreshInterval > 0 && workstreamId) {
      const intervalId = setInterval(() => {
        fetchAnalytics();
      }, refreshInterval);

      return () => clearInterval(intervalId);
    }
  }, [fetchAnalytics, refreshInterval, workstreamId]);

  // Computed values
  const hasData = analytics !== null;
  
  const isActive = !!analytics?.last_active_date && (() => {
    const lastActiveDate = new Date(analytics.last_active_date);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return lastActiveDate >= thirtyDaysAgo;
  })();

  const weeklyTrend = (() => {
    if (!analytics) return 'no-data';
    
    const thisWeek = analytics.hours_this_week;
    const lastWeek = analytics.hours_last_week;
    
    if (thisWeek === 0 && lastWeek === 0) return 'no-data';
    if (lastWeek === 0) return 'up';
    
    const changeRatio = thisWeek / lastWeek;
    
    if (changeRatio > 1.1) return 'up';
    if (changeRatio < 0.9) return 'down';
    return 'stable';
  })();

  const averageHoursPerSession = (() => {
    if (!analytics || analytics.total_session_count === 0) return 0;
    return analytics.total_hours / analytics.total_session_count;
  })();

  // If no workstreamId provided, return empty state
  if (!workstreamId) {
    return {
      analytics: null,
      loading: false,
      error: null,
      lastFetched: null,
      fetchAnalytics: async () => {},
      refresh: async () => {},
      clearError: () => {},
      hasData: false,
      isActive: false,
      weeklyTrend: 'no-data',
      averageHoursPerSession: 0,
    };
  }

  return {
    analytics,
    loading,
    error,
    lastFetched,
    fetchAnalytics,
    refresh,
    clearError,
    hasData,
    isActive,
    weeklyTrend,
    averageHoursPerSession,
  };
}

// ===== UTILITY FUNCTIONS =====

/**
 * Format hours to a human-readable string
 */
export function formatHours(hours: number): string {
  if (hours === 0) return '0h';
  if (hours < 1) return `${Math.round(hours * 60)}m`;
  
  const wholeHours = Math.floor(hours);
  const minutes = Math.round((hours - wholeHours) * 60);
  
  if (minutes === 0) return `${wholeHours}h`;
  return `${wholeHours}h ${minutes}m`;
}

/**
 * Get a color for the weekly trend
 */
export function getTrendColor(trend: 'up' | 'down' | 'stable' | 'no-data'): string {
  switch (trend) {
    case 'up': return 'text-green-600';
    case 'down': return 'text-red-600';
    case 'stable': return 'text-blue-600';
    case 'no-data': return 'text-gray-400';
    default: return 'text-gray-400';
  }
}

/**
 * Get a human-readable trend description
 */
export function getTrendDescription(trend: 'up' | 'down' | 'stable' | 'no-data'): string {
  switch (trend) {
    case 'up': return 'Increasing activity';
    case 'down': return 'Decreasing activity';
    case 'stable': return 'Stable activity';
    case 'no-data': return 'No recent activity';
    default: return 'Unknown trend';
  }
}

/**
 * Calculate productivity score based on analytics
 */
export function calculateProductivityScore(analytics: WorkstreamAnalytics | null): number {
  if (!analytics) return 0;
  
  const {
    total_session_count,
    average_session_duration_minutes,
    hours_this_week,
    sessions_this_week
  } = analytics;
  
  // Base score on session consistency and focus time
  let score = 0;
  
  // Session count factor (0-40 points)
  score += Math.min(total_session_count * 2, 40);
  
  // Focus time factor (0-30 points) - longer average sessions get higher scores
  if (average_session_duration_minutes >= 60) score += 30;
  else if (average_session_duration_minutes >= 30) score += 20;
  else if (average_session_duration_minutes >= 15) score += 10;
  
  // Recent activity factor (0-30 points)
  if (sessions_this_week >= 5) score += 30;
  else if (sessions_this_week >= 3) score += 20;
  else if (sessions_this_week >= 1) score += 10;
  
  return Math.min(score, 100);
}

/**
 * Check if a workstream needs attention (low activity)
 */
export function needsAttention(analytics: WorkstreamAnalytics | null): boolean {
  if (!analytics) return false;
  
  const daysSinceLastActive = analytics.last_active_date ? 
    (Date.now() - new Date(analytics.last_active_date).getTime()) / (1000 * 60 * 60 * 24) : 
    Infinity;
  
  return (
    analytics.sessions_this_week === 0 || 
    daysSinceLastActive > 14 ||
    (analytics.hours_this_week < analytics.hours_last_week * 0.5 && analytics.hours_last_week > 0)
  );
}