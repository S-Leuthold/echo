"use client";

import dynamic from 'next/dynamic';

// Lazy load visualization components
const ActivityHeatmap = dynamic(
  () => import('./visualization/ActivityHeatmap').then(mod => ({ default: mod.ActivityHeatmap })),
  {
    ssr: false,
    loading: () => (
      <div className="animate-pulse">
        <div className="flex gap-1 mb-2">
          <div className="h-3 w-12 bg-muted rounded text-xs"></div>
        </div>
        <div className="grid grid-cols-53 gap-1 max-w-full">
          {Array.from({ length: 371 }, (_, i) => (
            <div key={i} className="w-2.5 h-2.5 bg-muted rounded-sm"></div>
          ))}
        </div>
        <div className="flex justify-end mt-2 gap-2">
          <div className="flex items-center gap-1">
            <span className="text-xs text-muted-foreground">Less</span>
            {[0, 1, 2, 3, 4].map(level => (
              <div key={level} className="w-2.5 h-2.5 bg-muted rounded-sm"></div>
            ))}
            <span className="text-xs text-muted-foreground">More</span>
          </div>
        </div>
      </div>
    )
  }
);

const ActivitySparkline = dynamic(
  () => import('./visualization/ActivitySparkline').then(mod => ({ default: mod.ActivitySparkline })),
  {
    ssr: false,
    loading: () => (
      <div className="animate-pulse">
        <div className="h-16 bg-muted rounded"></div>
      </div>
    )
  }
);

const LabeledActivitySparkline = dynamic(
  () => import('./visualization/LabeledActivitySparkline').then(mod => ({ default: mod.LabeledActivitySparkline })),
  {
    ssr: false,
    loading: () => (
      <div className="animate-pulse">
        <div className="flex items-center justify-between mb-2">
          <div className="h-4 bg-muted rounded w-20"></div>
          <div className="h-4 bg-muted rounded w-16"></div>
        </div>
        <div className="h-16 bg-muted rounded"></div>
      </div>
    )
  }
);

const ProjectRoadmapVisualization = dynamic(
  () => import('./visualization/ProjectRoadmapVisualization').then(mod => ({ default: mod.ProjectRoadmapVisualization })),
  {
    ssr: false,
    loading: () => (
      <div className="animate-pulse space-y-4">
        <div className="h-6 bg-muted rounded w-40"></div>
        <div className="space-y-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="flex gap-4">
              <div className="flex flex-col items-center">
                <div className="w-6 h-6 bg-muted rounded-full"></div>
                {i < 3 && <div className="w-px h-16 bg-muted mt-2"></div>}
              </div>
              <div className="flex-1 space-y-2">
                <div className="h-5 bg-muted rounded w-32"></div>
                <div className="h-4 bg-muted rounded w-48"></div>
                <div className="h-4 bg-muted rounded w-20"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }
);

// Re-export with lazy loading
export {
  ActivityHeatmap as LazyActivityHeatmap,
  ActivitySparkline as LazyActivitySparkline,
  LabeledActivitySparkline as LazyLabeledActivitySparkline,
  ProjectRoadmapVisualization as LazyProjectRoadmapVisualization
};