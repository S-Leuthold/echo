/**
 * Lazy-loaded exports for project components
 * 
 * This file provides lazy-loaded versions of heavy components to improve
 * initial bundle size and loading performance. Components are only loaded
 * when actually needed.
 */

// Lazy-loaded UI components (heavy dependencies)
export { LazyMarkdownEditor as MarkdownEditor } from '@/components/ui/LazyMarkdownEditor';
export { 
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent
} from '@/components/ui/LazyChart';

// Lazy-loaded project creation components
export { 
  LazyProjectWizardEnhanced as ProjectWizardEnhanced,
  LazyCategorySelection as CategorySelection
} from './LazyProjectCreation';

// Lazy-loaded visualization components
export {
  LazyActivityHeatmap as ActivityHeatmap,
  LazyActivitySparkline as ActivitySparkline,
  LazyLabeledActivitySparkline as LabeledActivitySparkline,
  LazyProjectRoadmapVisualization as ProjectRoadmapVisualization
} from './LazyVisualization';

// Lightweight components (load immediately)
export { ProjectCard } from './cards/ProjectCard';
export { CompactProjectCard } from './cards/CompactProjectCard';
export { HierarchicalProjectCard } from './cards/HierarchicalProjectCard';
export { MetricCard } from './cards/MetricCard';
export { CategoryCard } from './cards/CategoryCard';

// Shared components (lightweight)
export { EditableField } from './shared/EditableField';
export { MetadataField } from './shared/MetadataField';
export { QuestionGroups } from './shared/QuestionGroups';