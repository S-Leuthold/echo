/**
 * Projects Components Export Index
 * 
 * Centralized exports for V2 hierarchical project components.
 */

// V2 Core Components
export { HierarchicalProjectList } from './HierarchicalProjectList';
export { HierarchicalProjectCard } from './cards/HierarchicalProjectCard';
export { CompactProjectCard } from './cards/CompactProjectCard';
export { ProjectDetailModal } from './ProjectDetailModal';

// Page Components (with Suspense boundaries)
export { default as ProjectsPageClient } from './ProjectsPageClient';
export { default as ProjectsPageSkeleton } from './ProjectsPageSkeleton';

// Legacy Components (may be deprecated)
export { ProjectCard } from './cards/ProjectCard';
export { ProjectList } from './ProjectList';
// export { HybridProjectCreator } from './HybridProjectCreator'; // Component removed

// Utility Components
export { FileUploadZone } from './FileUploadZone';
export { EditableField } from './shared/EditableField';
export { ActivitySparkline } from './visualization/ActivitySparkline';
export { LabeledActivitySparkline } from './visualization/LabeledActivitySparkline';
export { ActivityHeatmap } from './visualization/ActivityHeatmap';
export { MetricCard } from './cards/MetricCard';
export { NarrativeSection } from './NarrativeSection';
export { MetadataField } from './shared/MetadataField';
export { CategoryCard } from './cards/CategoryCard';
export { CategorySelection } from './creation/CategorySelection';
export { PlanningBrief } from './PlanningBrief';
export { QuestionGroups } from './shared/QuestionGroups';
export { ProjectRoadmapVisualization } from './visualization/ProjectRoadmapVisualization';

// Re-export V2 hooks for convenience
export { 
  useCleanProjects,
  // useCleanProjectWizard, // Hook removed
  useProjectForm, 
  useProjectTemplates,
  useFileUploads
} from '@/hooks/projects';