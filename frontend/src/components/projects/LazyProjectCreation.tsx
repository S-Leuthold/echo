"use client";

import dynamic from 'next/dynamic';
import { ComponentProps } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';

// Lazy load project creation wizard
const ProjectWizardEnhanced = dynamic(
  () => import('./creation/ProjectWizardEnhanced').then(mod => ({ default: mod.ProjectWizardEnhanced })),
  {
    ssr: false,
    loading: ({ isOpen }: { isOpen: boolean }) => isOpen ? (
      <Dialog open={isOpen} onOpenChange={() => {}}>
        <DialogContent className="max-w-4xl">
          <div className="p-6">
            <div className="animate-pulse">
              <div className="h-6 bg-muted rounded w-48 mb-4"></div>
              <div className="space-y-4">
                <div>
                  <div className="h-4 bg-muted rounded w-20 mb-2"></div>
                  <div className="h-10 bg-muted rounded"></div>
                </div>
                <div>
                  <div className="h-4 bg-muted rounded w-24 mb-2"></div>
                  <div className="h-24 bg-muted rounded"></div>
                </div>
                <div className="flex gap-2 justify-end">
                  <div className="h-10 w-20 bg-muted rounded"></div>
                  <div className="h-10 w-24 bg-muted rounded"></div>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    ) : null
  }
);

// Category selection component
const CategorySelection = dynamic(
  () => import('./creation/CategorySelection').then(mod => ({ default: mod.CategorySelection })),
  {
    ssr: false,
    loading: () => (
      <div className="animate-pulse">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="h-24 bg-muted rounded-lg"></div>
          ))}
        </div>
      </div>
    )
  }
);

// Re-export with lazy loading
interface ProjectWizardEnhancedProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (projectId: string) => void;
}

export function LazyProjectWizardEnhanced(props: ProjectWizardEnhancedProps) {
  return <ProjectWizardEnhanced {...props} />;
}

interface CategorySelectionProps {
  onSelect: (category: string) => void;
  selectedCategory?: string;
  className?: string;
}

export function LazyCategorySelection(props: CategorySelectionProps) {
  return <CategorySelection {...props} />;
}