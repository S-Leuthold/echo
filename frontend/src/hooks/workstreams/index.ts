/**
 * Workstream Hooks - Barrel Exports
 * 
 * Centralized exports for all workstream-related React hooks
 */

// Session management
export {
  useWorkstreamSessions,
  getTotalHours,
  getSessionsThisWeek,
  getMostRecentSession,
  getAverageSessionDuration,
  type SessionData,
  type UseWorkstreamSessionsOptions,
  type UseWorkstreamSessionsReturn,
} from './useWorkstreamSessions';

// Analytics
export {
  useWorkstreamAnalytics,
  formatHours,
  getTrendColor,
  getTrendDescription,
  calculateProductivityScore,
  needsAttention,
  type WorkstreamAnalytics,
  type UseWorkstreamAnalyticsOptions,
  type UseWorkstreamAnalyticsReturn,
} from './useWorkstreamAnalytics';

// Weekly reports (re-export from intelligence hooks)
export {
  useWorkstreamWeeklySummary,
} from '../intelligence/useWeeklyReports';