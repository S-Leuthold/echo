/**
 * Projects Components Export Index
 * 
 * Centralized exports for V2 hierarchical project components.
 */

// V2 Core Components
export { HierarchicalProjectList } from './HierarchicalProjectList';
export { HierarchicalProjectCard } from './HierarchicalProjectCard';
export { CompactProjectCard } from './CompactProjectCard';
export { CleanProjectWizard } from './CleanProjectWizard';
export { ProjectDetailModal } from './ProjectDetailModal';

// Legacy Components (may be deprecated)
export { ProjectCard } from './ProjectCard';
export { ProjectList } from './ProjectList';
export { HybridProjectCreator } from './HybridProjectCreator';

// Utility Components
export { FileUploadZone } from './FileUploadZone';
export { EditableField } from './EditableField';
export { ActivitySparkline } from './ActivitySparkline';
export { LabeledActivitySparkline } from './LabeledActivitySparkline';
export { ActivityHeatmap } from './ActivityHeatmap';
export { MetricCard } from './MetricCard';
export { NarrativeSection } from './NarrativeSection';
export { MetadataField } from './MetadataField';
export { CategoryCard } from './CategoryCard';
export { CategorySelection } from './CategorySelection';
export { PlanningBrief } from './PlanningBrief';
export { QuestionGroups } from './QuestionGroups';
export { ProjectRoadmapVisualization } from './ProjectRoadmapVisualization';

// Re-export V2 hooks for convenience
export { 
  useCleanProjects,
  useCleanProjectWizard,
  useProjectForm, 
  useProjectTemplates,
  useFileUploads
} from '@/hooks/projects';