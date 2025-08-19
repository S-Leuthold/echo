/**
 * useCleanProjects Hook
 * 
 * Hook for managing hierarchical projects with v2 API endpoints.
 * Supports both hierarchical and flattened views for backwards compatibility.
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  ParentProject, 
  ProjectListResponse,
  ProjectCreateRequest,
  WorkstreamAddRequest,
  SessionCreateRequest,
  ProjectStatus,
  ProjectCategory,
  FlatProject,
  validateProjectListResponse,
  validateProjectResponse,
  flattenProjectHierarchy,
  WorkstreamWithContext,
  ProjectWithContext
} from '@/types/clean-projects';

// ===== CONFIGURATION =====

interface CleanProjectsConfig {
  useHierarchicalView: boolean; // If true, return parent/workstream structure
  useFlatView: boolean;         // If true, flatten for backwards compatibility
  enableAnalytics: boolean;     // Include rollup analytics in requests
  apiBaseUrl?: string;          // Base URL for v2 API endpoints
}

const DEFAULT_CONFIG: CleanProjectsConfig = {
  useHierarchicalView: true,
  useFlatView: false,
  enableAnalytics: true,
  apiBaseUrl: process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8888',
};

// ===== HOOK RETURN TYPE =====

export interface UseCleanProjectsReturn {
  // Data
  parentProjects: ParentProject[];
  flatProjects: FlatProject[];
  workstreams: WorkstreamWithContext[];
  loading: boolean;
  error: string | null;
  
  // Actions
  createProject: (request: ProjectCreateRequest) => Promise<ParentProject>;
  updateProject: (projectId: string, updates: Partial<ParentProject>) => Promise<ParentProject>;
  addWorkstreams: (parentId: string, request: WorkstreamAddRequest) => Promise<WorkstreamWithContext[]>;
  createSession: (request: SessionCreateRequest) => Promise<void>;
  archiveProject: (projectId: string, forceArchiveChildren?: boolean) => Promise<void>;
  refreshProjects: () => Promise<void>;
  
  // Utilities
  getWorkstreamsByParent: (parentId: string) => WorkstreamWithContext[];
  getProjectWithContext: (projectId: string) => ProjectWithContext | WorkstreamWithContext | null;
  canLogSessionTo: (projectId: string) => boolean;
}

// ===== HOOK IMPLEMENTATION =====

export function useCleanProjects(config: Partial<CleanProjectsConfig> = {}): UseCleanProjectsReturn {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };
  
  // State
  const [parentProjects, setParentProjects] = useState<ParentProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Memoized computed data
  const flatProjects = useMemo(() => {
    if (!finalConfig.useFlatView) return [];
    
    return (parentProjects || []).flatMap(parent => flattenProjectHierarchy(parent));
  }, [parentProjects, finalConfig.useFlatView]);
  
  const workstreams = useMemo((): WorkstreamWithContext[] => {
    const allWorkstreams: WorkstreamWithContext[] = [];
    
    for (const parent of (parentProjects || [])) {
      if (parent.workstreams) {
        for (const workstream of parent.workstreams) {
          allWorkstreams.push({
            ...workstream,
            is_parent: false,
            parent_name: parent.name,
            full_display_name: `${parent.name} > ${workstream.name}`,
            session_count: 0, // TODO: Implement when we have session analytics
            recent_session_date: null,
          });
        }
      }
    }
    
    return allWorkstreams;
  }, [parentProjects]);
  
  // API helpers
  const fetchJson = useCallback(async (url: string, options: RequestInit = {}) => {
    const response = await fetch(`${finalConfig.apiBaseUrl}${url}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: response.statusText }));
      
      // Handle different error response formats
      let errorMessage: string;
      if (Array.isArray(errorData.detail)) {
        // FastAPI validation errors - extract the first error message
        errorMessage = errorData.detail[0]?.msg || 'Validation error';
      } else if (typeof errorData.detail === 'string') {
        // Simple string error message
        errorMessage = errorData.detail;
      } else if (errorData.message) {
        // Some APIs use 'message' instead of 'detail'
        errorMessage = errorData.message;
      } else {
        // Fallback to HTTP status
        errorMessage = `HTTP ${response.status}`;
      }
      
      throw new Error(errorMessage);
    }
    
    return response.json();
  }, [finalConfig.apiBaseUrl]);
  
  // Load projects
  const refreshProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = new URLSearchParams({
        include_workstreams: 'true',
        include_analytics: finalConfig.enableAnalytics.toString(),
        status: 'active', // Only fetch active projects, not archived ones
      });
      
      console.log('[useCleanProjects] Loading projects from:', `${finalConfig.apiBaseUrl}/v2/projects?${params}`);
      const data = await fetchJson(`/v2/projects?${params}`);
      console.log('[useCleanProjects] Raw API response:', data);
      const validated = validateProjectListResponse(data);
      console.log('[useCleanProjects] Validated projects:', validated);
      
      setParentProjects(validated.projects);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load projects';
      setError(message);
      console.error('Failed to load projects:', err);
    } finally {
      setLoading(false);
    }
  }, [fetchJson, finalConfig.enableAnalytics]);
  
  // Create parent project with workstreams
  const createProject = useCallback(async (request: ProjectCreateRequest): Promise<ParentProject> => {
    try {
      setError(null);
      
      // Debug logging
      console.log('Creating project with request:', request);
      console.log('Stringified request:', JSON.stringify(request));
      
      const data = await fetchJson('/v2/projects', {
        method: 'POST',
        body: JSON.stringify(request),
        headers: {
          'Idempotency-Key': `create-${Date.now()}-${Math.random()}`,
        },
      });
      
      const newProject = validateProjectResponse(data);
      
      // Update local state
      setParentProjects(prev => [newProject, ...prev]);
      
      return newProject;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create project';
      setError(message);
      throw new Error(message);
    }
  }, [fetchJson]);
  
  // Update existing project
  const updateProject = useCallback(async (
    projectId: string, 
    updates: Partial<ParentProject>
  ): Promise<ParentProject> => {
    try {
      setError(null);
      
      // Build update request with only the fields that should be sent to API
      const updateRequest: any = {};
      if (updates.name !== undefined) updateRequest.name = updates.name;
      if (updates.objective !== undefined) updateRequest.objective = updates.objective;
      if (updates.description !== undefined) updateRequest.description = updates.description;
      if (updates.status !== undefined) updateRequest.status = updates.status;
      if (updates.estimated_hours !== undefined) updateRequest.estimated_hours = updates.estimated_hours;
      if (updates.due_date !== undefined) updateRequest.due_date = updates.due_date;
      
      const data = await fetchJson(`/v2/projects/${projectId}`, {
        method: 'PATCH',
        body: JSON.stringify(updateRequest),
        headers: {
          'Idempotency-Key': `update-${projectId}-${Date.now()}-${Math.random()}`,
        },
      });
      
      const updatedProject = validateProjectResponse(data);
      
      // Update local state
      setParentProjects(prev => prev.map(parent => 
        parent.id === projectId ? updatedProject : parent
      ));
      
      return updatedProject;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update project';
      setError(message);
      throw new Error(message);
    }
  }, [fetchJson]);
  
  // Add workstreams to existing project
  const addWorkstreams = useCallback(async (
    parentId: string, 
    request: WorkstreamAddRequest
  ): Promise<WorkstreamWithContext[]> => {
    try {
      setError(null);
      
      const data = await fetchJson(`/v2/projects/${parentId}/workstreams`, {
        method: 'POST',
        body: JSON.stringify(request),
        headers: {
          'Idempotency-Key': `add-workstreams-${Date.now()}-${Math.random()}`,
        },
      });
      
      // Update local state - add workstreams to the parent
      setParentProjects(prev => prev.map(parent => {
        if (parent.id === parentId) {
          const newWorkstreams = Array.isArray(data) ? data : [];
          return {
            ...parent,
            workstreams: [...(parent.workstreams || []), ...newWorkstreams],
          };
        }
        return parent;
      }));
      
      // Return workstreams with context
      const parent = (parentProjects || []).find(p => p.id === parentId);
      return Array.isArray(data) ? data.map(ws => ({
        ...ws,
        is_parent: false,
        parent_name: parent?.name || 'Unknown',
        full_display_name: `${parent?.name || 'Unknown'} > ${ws.name}`,
        session_count: 0,
        recent_session_date: null,
      })) : [];
      
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add workstreams';
      setError(message);
      throw new Error(message);
    }
  }, [fetchJson, parentProjects]);
  
  // Create session (must target workstream)
  const createSession = useCallback(async (request: SessionCreateRequest): Promise<void> => {
    try {
      setError(null);
      
      // Validate that target is a workstream
      const isWorkstream = workstreams.some(ws => ws.id === request.project_id);
      if (!isWorkstream) {
        throw new Error('Sessions can only be created on workstreams, not parent projects');
      }
      
      await fetchJson('/v2/sessions', {
        method: 'POST',
        body: JSON.stringify(request),
      });
      
      // Refresh projects to update analytics
      await refreshProjects();
      
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create session';
      setError(message);
      throw new Error(message);
    }
  }, [fetchJson, workstreams, refreshProjects]);
  
  // Archive project with optional child archiving
  const archiveProject = useCallback(async (
    projectId: string, 
    forceArchiveChildren = false
  ): Promise<void> => {
    try {
      setError(null);
      
      await fetchJson(`/v2/projects/${projectId}`, {
        method: 'DELETE',
        body: JSON.stringify({ force_archive_children: forceArchiveChildren }),
      });
      
      // Update local state
      setParentProjects(prev => prev.filter(p => p.id !== projectId));
      
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to archive project';
      setError(message);
      throw new Error(message);
    }
  }, [fetchJson]);
  
  // Utility functions
  const getWorkstreamsByParent = useCallback((parentId: string): WorkstreamWithContext[] => {
    return workstreams.filter(ws => ws.parent_id === parentId);
  }, [workstreams]);
  
  const getProjectWithContext = useCallback((
    projectId: string
  ): ProjectWithContext | WorkstreamWithContext | null => {
    // Check if it's a parent project
    const parent = parentProjects.find(p => p.id === projectId);
    if (parent) {
      return {
        ...parent,
        is_parent: true,
        workstream_count: parent.workstreams?.length || 0,
        active_workstream_count: parent.workstreams?.filter(ws => ws.status === 'active').length || 0,
        has_recent_activity: (parent.rollup?.hours_this_week || 0) > 0,
        primary_categories: [...new Set(parent.workstreams?.map(ws => ws.category).filter(Boolean) || [])],
      };
    }
    
    // Check if it's a workstream
    return workstreams.find(ws => ws.id === projectId) || null;
  }, [parentProjects, workstreams]);
  
  const canLogSessionTo = useCallback((projectId: string): boolean => {
    return workstreams.some(ws => ws.id === projectId);
  }, [workstreams]);
  
  // Load projects on mount
  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);
  
  return {
    parentProjects,
    flatProjects,
    workstreams,
    loading,
    error,
    createProject,
    updateProject,
    addWorkstreams,
    createSession,
    archiveProject,
    refreshProjects,
    getWorkstreamsByParent,
    getProjectWithContext,
    canLogSessionTo,
  };
}

// ===== CONVENIENCE HOOKS =====

/**
 * Hook for hierarchical project view (default)
 */
export function useHierarchicalProjects() {
  return useCleanProjects({
    useHierarchicalView: true,
    useFlatView: false,
  });
}

/**
 * Hook for flat project view (backwards compatibility)
 */
export function useFlatProjects() {
  return useCleanProjects({
    useHierarchicalView: false,
    useFlatView: true,
  });
}

/**
 * Hook for workstream management
 */
export function useWorkstreams(parentId?: string) {
  const { workstreams, getWorkstreamsByParent, ...rest } = useCleanProjects();
  
  const filteredWorkstreams = useMemo(() => {
    return parentId ? getWorkstreamsByParent(parentId) : workstreams;
  }, [workstreams, parentId, getWorkstreamsByParent]);
  
  return {
    workstreams: filteredWorkstreams,
    allWorkstreams: workstreams,
    getWorkstreamsByParent,
    ...rest,
  };
}