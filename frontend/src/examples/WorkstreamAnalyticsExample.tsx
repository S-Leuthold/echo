/**
 * WorkstreamAnalyticsExample
 * 
 * Example component demonstrating how to use the new workstream hooks
 * for displaying real analytics data instead of mock data.
 */

import React from 'react';
import { 
  useWorkstreamAnalytics, 
  useWorkstreamSessions,
  formatHours,
  getTrendColor,
  getTrendDescription,
  needsAttention
} from '@/hooks/workstreams';

interface WorkstreamAnalyticsExampleProps {
  workstreamId: string;
}

export function WorkstreamAnalyticsExample({ workstreamId }: WorkstreamAnalyticsExampleProps) {
  // Use the analytics hook
  const {
    analytics,
    loading: analyticsLoading,
    error: analyticsError,
    weeklyTrend,
    isActive,
    refresh: refreshAnalytics
  } = useWorkstreamAnalytics(workstreamId);

  // Use the sessions hook for recent sessions
  const {
    sessions,
    loading: sessionsLoading,
    error: sessionsError,
    totalSessions,
    refresh: refreshSessions
  } = useWorkstreamSessions(workstreamId, { limit: 10 });

  // Handle loading state
  if (analyticsLoading) {
    return (
      <div className="p-4 border rounded-lg">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-2"></div>
          <div className="h-6 bg-gray-200 rounded w-1/2 mb-4"></div>
          <div className="space-y-2">
            <div className="h-4 bg-gray-200 rounded"></div>
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </div>
      </div>
    );
  }

  // Handle error state
  if (analyticsError) {
    return (
      <div className="p-4 border rounded-lg border-red-200 bg-red-50">
        <div className="text-red-800">
          <h3 className="font-medium">Error loading analytics</h3>
          <p className="text-sm mt-1">{analyticsError}</p>
          <button 
            onClick={refreshAnalytics}
            className="mt-2 px-3 py-1 text-xs bg-red-100 hover:bg-red-200 rounded"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Handle no data state
  if (!analytics) {
    return (
      <div className="p-4 border rounded-lg border-gray-200">
        <p className="text-gray-600">No analytics data available for this workstream.</p>
      </div>
    );
  }

  // Determine if workstream needs attention
  const attention = needsAttention(analytics);

  return (
    <div className="p-4 border rounded-lg space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">{analytics.workstream_name}</h3>
          <p className="text-sm text-gray-600">Analytics Dashboard</p>
        </div>
        {attention && (
          <div className="px-2 py-1 text-xs bg-orange-100 text-orange-800 rounded">
            Needs Attention
          </div>
        )}
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="text-center p-3 bg-blue-50 rounded">
          <div className="text-2xl font-bold text-blue-600">
            {formatHours(analytics.total_hours)}
          </div>
          <div className="text-sm text-blue-600">Total Hours</div>
        </div>
        
        <div className="text-center p-3 bg-green-50 rounded">
          <div className="text-2xl font-bold text-green-600">
            {analytics.total_session_count}
          </div>
          <div className="text-sm text-green-600">Total Sessions</div>
        </div>
        
        <div className="text-center p-3 bg-purple-50 rounded">
          <div className="text-2xl font-bold text-purple-600">
            {Math.round(analytics.average_session_duration_minutes)}m
          </div>
          <div className="text-sm text-purple-600">Avg Session</div>
        </div>
        
        <div className="text-center p-3 bg-gray-50 rounded">
          <div className={`text-2xl font-bold ${isActive ? 'text-green-600' : 'text-gray-400'}`}>
            {isActive ? 'Active' : 'Inactive'}
          </div>
          <div className="text-sm text-gray-600">Status</div>
        </div>
      </div>

      {/* Weekly Comparison */}
      <div className="bg-gray-50 p-4 rounded">
        <h4 className="font-medium mb-3">Weekly Activity</h4>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-sm text-gray-600">This Week</div>
            <div className="font-semibold">
              {formatHours(analytics.hours_this_week)} • {analytics.sessions_this_week} sessions
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-600">Last Week</div>
            <div className="font-semibold">
              {formatHours(analytics.hours_last_week)} • {analytics.sessions_last_week} sessions
            </div>
          </div>
        </div>
        <div className={`mt-2 text-sm ${getTrendColor(weeklyTrend)}`}>
          {getTrendDescription(weeklyTrend)}
        </div>
      </div>

      {/* Recent Sessions */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="font-medium">Recent Sessions</h4>
          <button 
            onClick={refreshSessions}
            disabled={sessionsLoading}
            className="text-sm text-blue-600 hover:text-blue-700 disabled:text-gray-400"
          >
            {sessionsLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
        
        {sessionsError ? (
          <div className="text-red-600 text-sm">{sessionsError}</div>
        ) : sessions.length === 0 ? (
          <div className="text-gray-600 text-sm">No recent sessions</div>
        ) : (
          <div className="space-y-2">
            {sessions.slice(0, 5).map((session) => (
              <div key={session.id} className="flex items-center justify-between py-2 border-b border-gray-100">
                <div>
                  <div className="text-sm font-medium">
                    {new Date(session.started_at).toLocaleDateString()}
                  </div>
                  <div className="text-xs text-gray-600">
                    {session.notes ? session.notes.substring(0, 50) + '...' : 'No notes'}
                  </div>
                </div>
                <div className="text-sm text-gray-600">
                  {Math.round(session.duration_minutes)}m
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Last Active */}
      {analytics.last_active_date && (
        <div className="text-sm text-gray-600">
          Last active: {new Date(analytics.last_active_date).toLocaleDateString()}
        </div>
      )}
    </div>
  );
}

export default WorkstreamAnalyticsExample;