/**
 * useProjects Hook
 * 
 * Custom hook for managing projects data and operations.
 * Supports both mock data and real API calls via dev mode.
 * Follows best practices: single responsibility, proper error handling,
 * memoization for performance.
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Project, 
  ProjectFilters, 
  ProjectSortBy, 
  SortOrder, 
  UseProjectsReturn,
  ProjectFormData,
  HierarchicalProject,
  HierarchicalProjectFormData,
  HierarchicalProjectsResponse,
  UseHierarchicalProjectsReturn,
  WorkstreamCreate,
  Workstream
} from '@/types/projects';
import { 
  mockProjects, 
  simulateApiDelay,
  getProjectsByStatus,
  getActiveProjects 
} from '@/mocks/projectData';
import { useDevMode } from '@/config/devMode';

const INITIAL_FILTERS: ProjectFilters = {
  status: undefined,
  type: undefined,
  phase: undefined,
  momentum: undefined,
  search: undefined
};

export const useProjects = (): UseProjectsReturn => {
  // Dev Mode Configuration
  const { config } = useDevMode();
  
  // State Management
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ProjectFilters>(INITIAL_FILTERS);
  const [sortBy, setSortBy] = useState<ProjectSortBy>('updated_date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Filtered and Sorted Projects (Memoized for Performance)
  const filteredAndSortedProjects = useMemo(() => {
    let filtered = [...projects];

    // Apply Filters
    if (filters.status && filters.status.length > 0) {
      filtered = filtered.filter(project => filters.status!.includes(project.status));
    }

    if (filters.type && filters.type.length > 0) {
      filtered = filtered.filter(project => filters.type!.includes(project.type));
    }

    if (filters.phase && filters.phase.length > 0) {
      filtered = filtered.filter(project => filters.phase!.includes(project.phase));
    }

    if (filters.momentum && filters.momentum.length > 0) {
      filtered = filtered.filter(project => filters.momentum!.includes(project.momentum));
    }

    if (filters.search && filters.search.trim()) {
      const searchTerm = filters.search.toLowerCase().trim();
      filtered = filtered.filter(project => 
        project.name.toLowerCase().includes(searchTerm) ||
        project.description.toLowerCase().includes(searchTerm) ||
        project.objective.toLowerCase().includes(searchTerm) ||
        project.current_state.toLowerCase().includes(searchTerm)
      );
    }

    // Apply Sorting
    filtered.sort((a, b) => {
      let aValue: string | number;
      let bValue: string | number;

      switch (sortBy) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'updated_date':
          aValue = new Date(a.updated_date).getTime();
          bValue = new Date(b.updated_date).getTime();
          break;
        case 'created_date':
          aValue = new Date(a.created_date).getTime();
          bValue = new Date(b.created_date).getTime();
          break;
        case 'hours_this_week':
          aValue = a.hours_this_week;
          bValue = b.hours_this_week;
          break;
        case 'progress_percentage':
          aValue = a.progress_percentage;
          bValue = b.progress_percentage;
          break;
        default:
          aValue = a.updated_date;
          bValue = b.updated_date;
      }

      if (sortOrder === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    return filtered;
  }, [projects, filters, sortBy, sortOrder]);

  // Load Projects (Mock Data or Real API based on dev config)
  const loadProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      if (config.useMockData) {
        // Mock data path
        await simulateApiDelay(600);
        setProjects(mockProjects);
      } else if (config.useRealAPI) {
        // Real API path - call our backend
        const response = await fetch('http://localhost:8000/projects', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        if (!response.ok) {
          throw new Error(`Failed to fetch projects: ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json();
        // The API returns an array of projects directly
        setProjects(Array.isArray(data) ? data : []);
        console.log('✅ Successfully loaded projects from API:', data.length);
      } else {
        // No data source configured
        setProjects([]);
      }
    } catch (err) {
      setError('Failed to load projects from API');
      console.error('Error loading projects:', err);
      // Fallback to mock data on API error
      setProjects(mockProjects);
    } finally {
      setLoading(false);
    }
  }, [config.useMockData, config.useRealAPI]);

  // Create Project
  const createProject = useCallback(async (data: ProjectFormData): Promise<Project> => {
    try {
      setLoading(true);
      setError(null);

      if (config.useMockData) {
        // Mock data path
        await simulateApiDelay(400);

        // Create new project object
        const newProject: Project = {
          id: `project-${Date.now()}`,
          name: data.name,
          description: data.description,
          type: data.type,
          status: 'active',
          phase: data.initial_phase || 'initiation',
          objective: data.objective,
          current_state: 'Project just created. Ready to begin work.',
          total_estimated_hours: data.estimated_hours || 40,
          total_actual_hours: 0,
          hours_this_week: 0,
          hours_last_week: 0,
          progress_percentage: 0,
          momentum: 'medium',
          created_date: new Date().toISOString().split('T')[0],
          updated_date: new Date().toISOString().split('T')[0],
          weekly_summaries: [],
          total_sessions: 0,
          sessions_this_week: 0
        };

        // Add to projects list
        setProjects(prev => [newProject, ...prev]);
        
        return newProject;
      } else if (config.useRealAPI) {
        // Real API path - call our backend
        const response = await fetch('http://localhost:8000/projects', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: data.name,
            description: data.description,
            type: data.type,
            priority: 'medium', // Default priority
            objective: data.objective,
            estimated_hours: data.estimated_hours || 40,
            initial_phase: data.initial_phase || 'initiation'
          }),
        });

        if (!response.ok) {
          throw new Error(`Failed to create project: ${response.status} ${response.statusText}`);
        }

        const newProject = await response.json();
        console.log('✅ Successfully created project via API:', newProject.id);
        
        // Add to projects list
        setProjects(prev => [newProject, ...prev]);
        
        return newProject;
      } else {
        throw new Error('No data source configured');
      }
    } catch (err) {
      setError('Failed to create project');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [config.useMockData, config.useRealAPI]);

  // Update Project
  const updateProject = useCallback(async (id: string, updates: Partial<Project>): Promise<Project> => {
    try {
      setLoading(true);
      setError(null);

      if (config.useMockData) {
        // Mock data path
        await simulateApiDelay(300);

        setProjects(prev => prev.map(project => 
          project.id === id 
            ? { 
                ...project, 
                ...updates, 
                updated_date: new Date().toISOString().split('T')[0] 
              }
            : project
        ));

        const updatedProject = projects.find(p => p.id === id);
        if (!updatedProject) {
          throw new Error('Project not found');
        }

        return { ...updatedProject, ...updates };
      } else if (config.useRealAPI) {
        // Real API path - call our backend
        const response = await fetch(`http://localhost:8000/projects/${id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(updates),
        });

        if (!response.ok) {
          throw new Error(`Failed to update project: ${response.status} ${response.statusText}`);
        }

        const updatedProject = await response.json();
        console.log('✅ Successfully updated project via API:', updatedProject.id);
        
        // Update projects list
        setProjects(prev => prev.map(project => 
          project.id === id ? updatedProject : project
        ));
        
        return updatedProject;
      } else {
        throw new Error('No data source configured');
      }
    } catch (err) {
      setError('Failed to update project');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [projects, config.useMockData, config.useRealAPI]);

  // Delete Project
  const deleteProject = useCallback(async (id: string): Promise<void> => {
    try {
      setLoading(true);
      setError(null);

      if (config.useMockData) {
        // Mock data path
        await simulateApiDelay(300);
        setProjects(prev => prev.filter(project => project.id !== id));
      } else if (config.useRealAPI) {
        // Real API path - call our backend
        const response = await fetch(`http://localhost:8000/projects/${id}`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          throw new Error(`Failed to delete project: ${response.status} ${response.statusText}`);
        }

        console.log('✅ Successfully deleted project via API:', id);
        
        // Remove from projects list
        setProjects(prev => prev.filter(project => project.id !== id));
      } else {
        throw new Error('No data source configured');
      }
    } catch (err) {
      setError('Failed to delete project');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [config.useMockData, config.useRealAPI]);

  // Refresh Projects
  const refreshProjects = useCallback(async (): Promise<void> => {
    await loadProjects();
  }, [loadProjects]);

  // Set Sorting
  const setSorting = useCallback((newSortBy: ProjectSortBy, newSortOrder: SortOrder) => {
    setSortBy(newSortBy);
    setSortOrder(newSortOrder);
  }, []);

  // Load projects on mount
  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  return {
    projects: filteredAndSortedProjects,
    loading,
    error,
    filters,
    sortBy,
    sortOrder,
    setFilters,
    setSorting,
    refreshProjects,
    createProject,
    updateProject,
    deleteProject
  };
};

// ===== V2 HIERARCHICAL PROJECTS HOOK =====

export const useHierarchicalProjects = (): UseHierarchicalProjectsReturn => {
  // Dev Mode Configuration
  const { config } = useDevMode();
  
  // State Management
  const [projects, setProjects] = useState<HierarchicalProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ProjectFilters>(INITIAL_FILTERS);
  const [sortBy, setSortBy] = useState<ProjectSortBy>('updated_date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Filtered and Sorted Projects (Memoized for Performance)
  const filteredAndSortedProjects = useMemo(() => {
    let filtered = [...projects];

    // Apply Filters
    if (filters.status && filters.status.length > 0) {
      filtered = filtered.filter(project => filters.status!.includes(project.status));
    }

    if (filters.search && filters.search.trim()) {
      const searchTerm = filters.search.toLowerCase().trim();
      filtered = filtered.filter(project => 
        project.name.toLowerCase().includes(searchTerm) ||
        (project.description && project.description.toLowerCase().includes(searchTerm)) ||
        (project.objective && project.objective.toLowerCase().includes(searchTerm)) ||
        (project.workstreams && project.workstreams.some(ws => 
          ws.name.toLowerCase().includes(searchTerm) ||
          (ws.description && ws.description.toLowerCase().includes(searchTerm))
        ))
      );
    }

    // Apply Sorting
    filtered.sort((a, b) => {
      let aValue: string | number;
      let bValue: string | number;

      switch (sortBy) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'updated_date':
          aValue = new Date(a.updated_at).getTime();
          bValue = new Date(b.updated_at).getTime();
          break;
        case 'created_date':
          aValue = new Date(a.created_at).getTime();
          bValue = new Date(b.created_at).getTime();
          break;
        case 'hours_this_week':
          aValue = a.rollup?.hours_this_week || 0;
          bValue = b.rollup?.hours_this_week || 0;
          break;
        case 'progress_percentage':
          // Use estimated_hours vs actual hours as progress proxy
          aValue = a.estimated_hours ? ((a.rollup?.total_hours || 0) / a.estimated_hours) * 100 : 0;
          bValue = b.estimated_hours ? ((b.rollup?.total_hours || 0) / b.estimated_hours) * 100 : 0;
          break;
        default:
          aValue = a.updated_at;
          bValue = b.updated_at;
      }

      if (sortOrder === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    return filtered;
  }, [projects, filters, sortBy, sortOrder]);

  // Load Projects from V2 API
  const loadProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      if (config.useMockData) {
        // Mock data path - convert mock data to hierarchical structure
        await simulateApiDelay(600);
        const hierarchicalProjects: HierarchicalProject[] = mockProjects.map(project => ({
          id: project.id,
          name: project.name,
          parent_id: null,
          category: null,
          objective: project.objective,
          description: project.description,
          status: project.status,
          estimated_hours: project.total_estimated_hours,
          due_date: undefined,
          created_at: project.created_date + 'T00:00:00.000Z',
          updated_at: project.updated_date + 'T00:00:00.000Z',
          workstreams: [{
            id: `${project.id}-general`,
            name: 'General',
            parent_id: project.id,
            category: 'admin',
            description: 'Default workstream',
            status: project.status,
            created_at: project.created_date + 'T00:00:00.000Z',
            updated_at: project.updated_date + 'T00:00:00.000Z'
          }],
          rollup: {
            total_hours: project.total_actual_hours,
            hours_this_week: project.hours_this_week,
            hours_last_week: project.hours_last_week,
            total_sessions: project.total_sessions,
            sessions_this_week: project.sessions_this_week,
            workstream_breakdown: { 'General': project.total_actual_hours }
          }
        }));
        setProjects(hierarchicalProjects);
      } else if (config.useRealAPI) {
        // Real V2 API path
        const response = await fetch('http://localhost:8888/v2/projects?include_workstreams=true&include_analytics=true', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        if (!response.ok) {
          throw new Error(`Failed to fetch projects: ${response.status} ${response.statusText}`);
        }
        
        const data: HierarchicalProjectsResponse = await response.json();
        setProjects(data.projects);
        console.log('✅ Successfully loaded hierarchical projects from V2 API:', data.projects.length);
      } else {
        // No data source configured
        setProjects([]);
      }
    } catch (err) {
      setError('Failed to load projects from V2 API');
      console.error('Error loading hierarchical projects:', err);
      // Fallback to empty list on API error
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [config.useMockData, config.useRealAPI]);

  // Create Project with V2 API
  const createProject = useCallback(async (data: HierarchicalProjectFormData): Promise<HierarchicalProject> => {
    try {
      setLoading(true);
      setError(null);

      if (config.useMockData) {
        // Mock data path
        await simulateApiDelay(400);
        const newProject: HierarchicalProject = {
          id: `project-${Date.now()}`,
          name: data.name,
          parent_id: null,
          category: null,
          objective: data.objective,
          description: data.description,
          status: 'active',
          estimated_hours: data.estimated_hours,
          due_date: data.due_date,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          workstreams: data.workstreams?.map((ws, index) => ({
            id: `ws-${Date.now()}-${index}`,
            name: ws.name,
            parent_id: `project-${Date.now()}`,
            category: ws.category,
            description: ws.description,
            status: 'active',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })) || [{
            id: `ws-${Date.now()}-default`,
            name: 'General',
            parent_id: `project-${Date.now()}`,
            category: 'admin',
            description: 'Default workstream',
            status: 'active',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }],
          rollup: {
            total_hours: 0,
            hours_this_week: 0,
            hours_last_week: 0,
            total_sessions: 0,
            sessions_this_week: 0,
            workstream_breakdown: {}
          }
        };

        setProjects(prev => [newProject, ...prev]);
        return newProject;
      } else if (config.useRealAPI) {
        // Real V2 API path
        const response = await fetch('http://localhost:8888/v2/projects', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          throw new Error(`Failed to create project: ${response.status} ${response.statusText}`);
        }

        const newProject: HierarchicalProject = await response.json();
        console.log('✅ Successfully created hierarchical project via V2 API:', newProject.id);
        
        setProjects(prev => [newProject, ...prev]);
        return newProject;
      } else {
        throw new Error('No data source configured');
      }
    } catch (err) {
      setError('Failed to create project');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [config.useMockData, config.useRealAPI]);

  // Update Project (V2 API doesn't have update yet, placeholder)
  const updateProject = useCallback(async (id: string, updates: Partial<HierarchicalProject>): Promise<HierarchicalProject> => {
    // TODO: Implement when V2 API has update endpoint
    throw new Error('Update not implemented for V2 API yet');
  }, []);

  // Delete Project (V2 API uses archive)
  const deleteProject = useCallback(async (id: string): Promise<void> => {
    try {
      setLoading(true);
      setError(null);

      if (config.useMockData) {
        // Mock data path
        await simulateApiDelay(300);
        setProjects(prev => prev.filter(project => project.id !== id));
      } else if (config.useRealAPI) {
        // Real V2 API path
        const response = await fetch(`http://localhost:8888/v2/projects/${id}`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          throw new Error(`Failed to delete project: ${response.status} ${response.statusText}`);
        }

        console.log('✅ Successfully archived project via V2 API:', id);
        setProjects(prev => prev.filter(project => project.id !== id));
      } else {
        throw new Error('No data source configured');
      }
    } catch (err) {
      setError('Failed to delete project');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [config.useMockData, config.useRealAPI]);

  // Add Workstreams to existing project
  const addWorkstreams = useCallback(async (parentId: string, workstreams: WorkstreamCreate[]): Promise<Workstream[]> => {
    try {
      setLoading(true);
      setError(null);

      if (config.useMockData) {
        // Mock data path
        await simulateApiDelay(300);
        const newWorkstreams: Workstream[] = workstreams.map((ws, index) => ({
          id: `ws-${Date.now()}-${index}`,
          name: ws.name,
          parent_id: parentId,
          category: ws.category,
          description: ws.description,
          status: 'active',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }));

        // Update the project in state
        setProjects(prev => prev.map(project => 
          project.id === parentId 
            ? { ...project, workstreams: [...(project.workstreams || []), ...newWorkstreams] }
            : project
        ));

        return newWorkstreams;
      } else if (config.useRealAPI) {
        // Real V2 API path
        const response = await fetch(`http://localhost:8888/v2/projects/${parentId}/workstreams`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ workstreams }),
        });

        if (!response.ok) {
          throw new Error(`Failed to add workstreams: ${response.status} ${response.statusText}`);
        }

        const newWorkstreams: Workstream[] = await response.json();
        console.log('✅ Successfully added workstreams via V2 API:', newWorkstreams.length);
        
        // Update the project in state
        setProjects(prev => prev.map(project => 
          project.id === parentId 
            ? { ...project, workstreams: [...(project.workstreams || []), ...newWorkstreams] }
            : project
        ));
        
        return newWorkstreams;
      } else {
        throw new Error('No data source configured');
      }
    } catch (err) {
      setError('Failed to add workstreams');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [config.useMockData, config.useRealAPI]);

  // Refresh Projects
  const refreshProjects = useCallback(async (): Promise<void> => {
    await loadProjects();
  }, [loadProjects]);

  // Set Sorting
  const setSorting = useCallback((newSortBy: ProjectSortBy, newSortOrder: SortOrder) => {
    setSortBy(newSortBy);
    setSortOrder(newSortOrder);
  }, []);

  // Load projects on mount
  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  return {
    projects: filteredAndSortedProjects,
    loading,
    error,
    filters,
    sortBy,
    sortOrder,
    setFilters,
    setSorting,
    refreshProjects,
    createProject,
    updateProject,
    deleteProject,
    addWorkstreams
  };
};