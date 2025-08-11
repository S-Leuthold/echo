/**
 * useCleanProjectWizard Hook
 * 
 * Manages state and logic for the streamlined project creation wizard.
 * Handles validation, step navigation, and API calls.
 */

import { useState, useCallback, useEffect } from 'react';
import { 
  ProjectCreateRequest,
  WorkstreamCreate,
  ProjectCategory
} from '@/types/clean-projects';
import { useCleanProjects } from './useCleanProjects';

interface WizardState {
  currentStep: 1 | 2 | 3;
  projectData: Partial<ProjectCreateRequest>;
  validation: Record<string, string>;
  isSubmitting: boolean;
  error: string | null;
}

const INITIAL_STATE: WizardState = {
  currentStep: 1,
  projectData: {
    name: '',
    objective: '',
    description: '',
    estimated_hours: undefined,
    due_date: undefined,
    workstreams: []
  },
  validation: {},
  isSubmitting: false,
  error: null
};

// LocalStorage key for persisting wizard state
const STORAGE_KEY = 'echo-project-wizard-draft';

export function useCleanProjectWizard() {
  // Load saved state from localStorage
  const loadSavedState = (): WizardState => {
    if (typeof window === 'undefined') return INITIAL_STATE;
    
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...INITIAL_STATE, ...parsed };
      }
    } catch (error) {
      console.warn('Failed to load wizard draft:', error);
    }
    
    return INITIAL_STATE;
  };

  // State management
  const [state, setState] = useState<WizardState>(loadSavedState);
  const { createProject: apiCreateProject } = useCleanProjects();

  // Auto-save to localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    try {
      if (state.projectData.name || state.projectData.objective) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (error) {
      console.warn('Failed to save wizard draft:', error);
    }
  }, [state]);

  // Update current step
  const setCurrentStep = useCallback((step: 1 | 2 | 3) => {
    setState(prev => ({ ...prev, currentStep: step }));
  }, []);

  // Update project data
  const updateProjectData = useCallback((updates: Partial<ProjectCreateRequest>) => {
    setState(prev => ({
      ...prev,
      projectData: { ...prev.projectData, ...updates },
      validation: {} // Clear validation on update
    }));
  }, []);

  // Validate a specific step - simplified to avoid infinite loops
  const validateStep = useCallback((step: number): boolean => {
    // Simple validation without updating state during validation
    const currentData = state.projectData;
    
    switch (step) {
      case 1:
        return !!(currentData.name?.trim() && currentData.name.trim().length >= 2);
      case 2:
        return true; // Workstreams are optional
      case 3:
        return !!(currentData.name?.trim());
      default:
        return false;
    }
  }, [state.projectData]);

  // Create project via API
  const createProject = useCallback(async (): Promise<string | null> => {
    setState(prev => ({ ...prev, isSubmitting: true, error: null }));

    try {
      // Prepare the request
      const request: ProjectCreateRequest = {
        name: state.projectData.name!.trim(),
        objective: state.projectData.objective?.trim() || undefined,
        description: state.projectData.description?.trim() || undefined,
        estimated_hours: state.projectData.estimated_hours,
        due_date: state.projectData.due_date,
        workstreams: state.projectData.workstreams && state.projectData.workstreams.length > 0
          ? state.projectData.workstreams
          : undefined // API will create default "General" workstream
      };

      // Call API
      const project = await apiCreateProject(request);
      
      // Clear saved draft on success
      if (typeof window !== 'undefined') {
        localStorage.removeItem(STORAGE_KEY);
      }

      setState(prev => ({ ...prev, isSubmitting: false }));
      return project.id;

    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create project';
      setState(prev => ({ 
        ...prev, 
        isSubmitting: false, 
        error: message 
      }));
      return null;
    }
  }, [state.projectData, apiCreateProject]);

  // Reset wizard to initial state
  const resetWizard = useCallback(() => {
    setState(INITIAL_STATE);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  // Clear error
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  return {
    // State
    currentStep: state.currentStep,
    projectData: state.projectData,
    validation: state.validation,
    isSubmitting: state.isSubmitting,
    error: state.error,

    // Actions
    setCurrentStep,
    updateProjectData,
    validateStep,
    createProject,
    resetWizard,
    clearError
  };
}