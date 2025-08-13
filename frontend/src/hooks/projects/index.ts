/**
 * Projects Hooks Export Index
 * 
 * Centralized exports for V2 hierarchical project hooks.
 */

// V2 Hierarchical Project Hooks
export { 
  useCleanProjects, 
  useHierarchicalProjects, 
  useFlatProjects, 
  useWorkstreams 
} from './useCleanProjects';

// export { useCleanProjectWizard } from './useCleanProjectWizard'; // Hook removed

// Utility Hooks
export { useProjectForm, useProjectTemplates } from './useProjectForm';
export { useFileUploads } from './useFileUploads';

// Re-export V2 types for convenience
export type {
  UseCleanProjectsReturn,
  ParentProject,
  WorkstreamWithContext,
  ProjectWithContext
} from '@/types/clean-projects';