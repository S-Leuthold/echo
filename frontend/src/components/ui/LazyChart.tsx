"use client";

import dynamic from 'next/dynamic';
import { ComponentProps } from 'react';

// Lazy load chart components to split recharts library
const ChartContainer = dynamic(
  () => import('./chart').then(mod => ({ default: mod.ChartContainer })),
  {
    ssr: false,
    loading: () => (
      <div className="flex aspect-video justify-center items-center border border-border rounded-lg bg-muted/50">
        <div className="animate-pulse">
          <div className="h-4 bg-muted rounded w-24 mb-2"></div>
          <div className="h-32 w-64 bg-muted rounded"></div>
        </div>
      </div>
    )
  }
);

const ChartTooltip = dynamic(
  () => import('./chart').then(mod => ({ default: mod.ChartTooltip })),
  { ssr: false }
);

const ChartTooltipContent = dynamic(
  () => import('./chart').then(mod => ({ default: mod.ChartTooltipContent })),
  { ssr: false }
);

const ChartLegend = dynamic(
  () => import('./chart').then(mod => ({ default: mod.ChartLegend })),
  { ssr: false }
);

const ChartLegendContent = dynamic(
  () => import('./chart').then(mod => ({ default: mod.ChartLegendContent })),
  { ssr: false }
);

// Re-export all chart components with lazy loading
export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent
};