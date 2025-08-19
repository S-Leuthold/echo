/**
 * Projects Page
 * 
 * Main projects dashboard using V2 hierarchical project architecture.
 * Uses Suspense boundary to handle useSearchParams properly for static generation.
 */

import { Suspense } from 'react';
import ProjectsPageClient from '@/components/projects/ProjectsPageClient';
import ProjectsPageSkeleton from '@/components/projects/ProjectsPageSkeleton';

export default function ProjectsPage() {
  return (
    <Suspense fallback={<ProjectsPageSkeleton />}>
      <ProjectsPageClient />
    </Suspense>
  );
}