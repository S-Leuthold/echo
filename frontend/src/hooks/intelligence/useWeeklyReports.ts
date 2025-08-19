/**
 * Weekly Reports React Hooks
 * 
 * Hooks for managing the two types of weekly reports:
 * 1. Workstream Weekly Summaries - AI-generated summaries for individual workstreams
 * 2. Project Status Reports - Executive-level project health aggregating workstream summaries
 */

import { useState, useEffect, useCallback } from 'react';
import { useToast } from '@/contexts/ToastContext';

// ===== TYPES =====

interface WeeklyReport {
  id: string;
  project_id: string;
  parent_project_id?: string;
  report_type: 'workstream_summary' | 'weekly_status';
  period_start: string;
  period_end: string;
  period_label: string;
  executive_summary: string;
  detailed_report: string;
  accomplishments: Array<{ title?: string; description?: string; [key: string]: any }>;
  blockers: Array<{ title?: string; description?: string; [key: string]: any }>;
  next_period_priorities: string[];
  confidence_score: number;
  source_session_count: number;
  source_data_hours: number;
  generated_at: string;
}

interface UseWeeklyReportOptions {
  autoGenerate?: boolean;
  pollInterval?: number;
  cacheTime?: number;
}

interface WeeklyReportState {
  data: WeeklyReport | null;
  loading: boolean;
  error: string | null;
  generating: boolean;
}

// ===== BASE HOOK =====

function useWeeklyReportBase(
  endpoint: string,
  options: UseWeeklyReportOptions = {}
) {
  const [state, setState] = useState<WeeklyReportState>({
    data: null,
    loading: false,
    error: null,
    generating: false
  });
  
  const { showSuccess, showError } = useToast();

  const generateReport = useCallback(async (forceRegenerate = false) => {
    setState(prev => ({ ...prev, generating: true, error: null }));
    
    try {
      const params = new URLSearchParams();
      if (forceRegenerate) params.append('force_regenerate', 'true');
      
      const url = `${endpoint}?${params}`;
      const response = await fetch(url, { method: 'POST' });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || `HTTP ${response.status}: ${response.statusText}`);
      }
      
      const report = await response.json();
      setState(prev => ({ 
        ...prev, 
        data: report, 
        generating: false,
        error: null 
      }));
      
      return report;
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to generate report';
      setState(prev => ({ 
        ...prev, 
        generating: false,
        error: errorMessage 
      }));
      
      showError(errorMessage, 'Generation Failed');
      
      throw error;
    }
  }, [endpoint, showSuccess, showError]);

  const fetchExisting = useCallback(async () => {
    // TODO: Implement when reports endpoint is available
    // For now, just return without fetching
    return;
    
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      // Try to get existing reports from the reports list endpoint
      const baseEndpoint = endpoint.split('/weekly-')[0];
      const response = await fetch(`${baseEndpoint}/reports`);
      
      if (response.ok) {
        const reports = await response.json();
        // Find the most recent report of the right type
        const reportType = endpoint.includes('workstream') ? 'workstream_summary' : 'weekly_status';
        const latestReport = reports
          .filter((r: WeeklyReport) => r.report_type === reportType)
          .sort((a: WeeklyReport, b: WeeklyReport) => 
            new Date(b.generated_at).getTime() - new Date(a.generated_at).getTime()
          )[0];
          
        setState(prev => ({ 
          ...prev, 
          data: latestReport || null, 
          loading: false 
        }));
        
        return latestReport;
      } else {
        setState(prev => ({ ...prev, loading: false }));
      }
    } catch (error) {
      console.warn('Failed to fetch existing report:', error);
      setState(prev => ({ ...prev, loading: false }));
    }
  }, [endpoint]);

  const refresh = useCallback(async () => {
    await fetchExisting();
  }, [fetchExisting]);

  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  // Auto-generate on mount if requested
  useEffect(() => {
    if (options.autoGenerate && endpoint) {
      // Generate report automatically on mount
      generateReport(false);
    }
  }, [endpoint]); // Only run when endpoint changes (component mounts with ID)

  return {
    ...state,
    generateReport,
    refresh,
    clearError,
    hasData: !!state.data,
    isRecent: state.data ? 
      (Date.now() - new Date(state.data.generated_at).getTime()) < 24 * 60 * 60 * 1000 : 
      false
  };
}

// ===== WORKSTREAM WEEKLY SUMMARY HOOK =====

export function useWorkstreamWeeklySummary(
  workstreamId: string | null, 
  options: UseWeeklyReportOptions = {}
) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8888';
  const endpoint = workstreamId ? 
    `${apiUrl}/v2/workstreams/${workstreamId}/weekly-summary` : 
    null;

  const result = useWeeklyReportBase(endpoint || '', {
    autoGenerate: false, // Don't auto-generate workstream summaries
    ...options
  });

  // Disable hooks when no workstream ID
  if (!workstreamId) {
    return {
      data: null,
      loading: false,
      error: null,
      generating: false,
      generateReport: async () => null,
      refresh: async () => {},
      clearError: () => {},
      hasData: false,
      isRecent: false
    };
  }

  return result;
}

// ===== PROJECT STATUS REPORT HOOK =====

export function useProjectStatusReport(
  projectId: string | null, 
  options: UseWeeklyReportOptions = {}
) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8888';
  const endpoint = projectId ? 
    `${apiUrl}/v2/projects/${projectId}/weekly-status` : 
    null;

  const result = useWeeklyReportBase(endpoint || '', {
    autoGenerate: false, // Don't auto-generate project status
    ...options
  });

  // Disable hooks when no project ID
  if (!projectId) {
    return {
      data: null,
      loading: false,
      error: null,
      generating: false,
      generateReport: async () => null,
      refresh: async () => {},
      clearError: () => {},
      hasData: false,
      isRecent: false
    };
  }

  return result;
}

// ===== COMBINED PROJECT INTELLIGENCE HOOK =====

export function useProjectIntelligence(projectId: string | null) {
  const projectStatus = useProjectStatusReport(projectId);
  
  // For workstream summaries, we'll need to get them individually
  // This hook provides the project-level intelligence
  
  return {
    projectStatus: projectStatus.data,
    projectStatusLoading: projectStatus.loading,
    projectStatusError: projectStatus.error,
    projectStatusGenerating: projectStatus.generating,
    
    generateProjectStatus: projectStatus.generateReport,
    refreshProjectStatus: projectStatus.refresh,
    
    // Aggregate project metrics
    hasRecentIntelligence: projectStatus.isRecent,
    totalSessions: projectStatus.data?.source_session_count || 0,
    totalHours: projectStatus.data?.source_data_hours || 0,
    confidenceScore: projectStatus.data?.confidence_score || 0,
    
    // Combined loading state
    loading: projectStatus.loading,
    generating: projectStatus.generating,
    
    // Error handling
    error: projectStatus.error,
    clearError: projectStatus.clearError
  };
}

// ===== HELPER FUNCTIONS =====

export function isReportStale(report: WeeklyReport | null, maxAgeHours = 168): boolean {
  if (!report) return true;
  
  const reportAge = Date.now() - new Date(report.generated_at).getTime();
  const maxAgeMs = maxAgeHours * 60 * 60 * 1000;
  
  return reportAge > maxAgeMs;
}

export function formatReportPeriod(report: WeeklyReport | null): string {
  if (!report) return '';
  
  return report.period_label || 
    `${new Date(report.period_start).toLocaleDateString()} - ${new Date(report.period_end).toLocaleDateString()}`;
}