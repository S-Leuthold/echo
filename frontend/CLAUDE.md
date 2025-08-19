# CLAUDE.md - Frontend Development (React/Next.js)

This file provides comprehensive guidance for Claude Code when working with the Echo frontend (`frontend/` directory). The frontend is a modern React application built with Next.js 15+, featuring performance optimization, lazy loading, and comprehensive testing.

## Frontend Architecture Overview

### Core Technologies
- **Framework**: Next.js 15+ with App Router
- **UI Library**: React 19+ with hooks and Suspense
- **Styling**: TailwindCSS with utility-first approach
- **Components**: Radix UI primitives with custom implementations
- **State Management**: Zustand for client state, SWR for server state
- **Testing**: Jest + Testing Library + Playwright for E2E
- **Performance**: Code splitting, lazy loading, bundle optimization

### Key Design Principles
1. **Performance First**: Lazy loading, code splitting, bundle optimization
2. **Component Organization**: Feature-based structure with clear boundaries
3. **Type Safety**: Comprehensive TypeScript coverage
4. **Accessibility**: ARIA compliance using Radix UI primitives
5. **Progressive Loading**: Suspense boundaries with skeleton states
6. **Error Resilience**: Error boundaries throughout the component tree

## Development Commands

### Basic Development Workflow
```bash
# Navigate to frontend directory
cd frontend

# Development server with hot reload
npm run dev                    # Starts on http://localhost:3000

# Production build and optimization
npm run build                  # Production build
npm run build:analyze          # Build with bundle analysis
npm start                      # Start production server

# Testing
npm test                       # Run Jest tests
npm run test:watch            # Watch mode for development
npm run test:coverage         # Generate coverage report

# Code quality
npm run lint                   # ESLint validation
npm run lint:fix              # Auto-fix linting issues
```

### Performance Monitoring
```bash
# Bundle analysis for optimization
npm run build:analyze          # Generates bundle analyzer report

# Development performance tracking
npm run dev                    # Check browser console for load metrics

# E2E testing with visual regression
npx playwright test tests/visual/           # Visual tests
npx playwright test tests/e2e/             # Integration tests
npx playwright test --ui                   # Interactive test runner
```

## Component Organization & Architecture

### Feature-Based Structure
The frontend follows a feature-based organization optimized for performance:

```
src/
├── app/                    # Next.js App Router pages
├── components/             # Feature-organized components
│   ├── projects/          # Project management components
│   │   ├── cards/         # Project display components
│   │   ├── creation/      # Project creation workflows
│   │   ├── shared/        # Common project components
│   │   ├── visualization/ # Data visualization components
│   │   └── index.lazy.ts  # Lazy loading exports
│   ├── session/           # Session management components
│   ├── ui/                # Base UI components
│   └── shared/            # Cross-feature shared components
├── hooks/                 # Custom React hooks
├── services/              # API and business logic
├── types/                 # TypeScript type definitions
├── utils/                 # Utility functions
└── test-utils/            # Testing utilities
```

### Lazy Loading Patterns (Required)
Always use lazy loading for heavy components to maintain performance:

```typescript
// Correct pattern - USE THIS for heavy components
import { lazy, Suspense } from 'react';

// Lazy load heavy components (>50KB or with heavy dependencies)
const LazyProjectWizard = lazy(() => 
  import('./projects/ProjectWizard').then(module => ({
    default: module.ProjectWizard
  }))
);

const LazyVisualization = lazy(() => 
  import('./projects/visualization/ProjectRoadmap')
);

// Use with proper Suspense boundaries and skeletons
export function ProjectsPage() {
  return (
    <div>
      <Suspense fallback={<ProjectWizardSkeleton />}>
        <LazyProjectWizard />
      </Suspense>
      
      <Suspense fallback={<VisualizationSkeleton />}>
        <LazyVisualization />
      </Suspense>
    </div>
  );
}
```

### Lazy Loading Index Files
Use structured lazy loading exports for better organization:

```typescript
// components/projects/index.lazy.ts
import { lazy } from 'react';

// Heavy components requiring code splitting
export const LazyProjectCreation = lazy(() => 
  import('./creation/ProjectWizardEnhanced').then(m => ({
    default: m.ProjectWizardEnhanced
  }))
);

export const LazyVisualization = lazy(() => 
  import('./visualization/ProjectRoadmapVisualization').then(m => ({
    default: m.ProjectRoadmapVisualization  
  }))
);

// Import in components
import { LazyProjectCreation } from '../index.lazy';
```

### Avoiding Anti-Patterns
```typescript
// WRONG - Don't directly import heavy components
// BAD: import { ProjectWizard } from './projects/ProjectWizard';
// BAD: import { Recharts } from 'recharts';

// WRONG - Don't forget Suspense boundaries
// BAD: <LazyComponent />  // Missing Suspense wrapper

// CORRECT - Always use lazy loading with Suspense
import { LazyProjectWizard } from './index.lazy';

<Suspense fallback={<ComponentSkeleton />}>
  <LazyProjectWizard />
</Suspense>
```

## Component Development Patterns

### Modern React Component Structure
```typescript
'use client'; // Add when client-side features needed

import React, { useState, useEffect, Suspense } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Project } from '@/types/projects';

interface ProjectCardProps {
  project: Project;
  onEdit?: (project: Project) => void;
  onDelete?: (projectId: number) => void;
  className?: string;
}

export function ProjectCard({ 
  project, 
  onEdit, 
  onDelete, 
  className 
}: ProjectCardProps) {
  const [isLoading, setIsLoading] = useState(false);
  
  const handleEdit = async () => {
    if (!onEdit) return;
    setIsLoading(true);
    try {
      await onEdit(project);
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <Card className={cn("project-card", className)}>
      <CardHeader>
        <CardTitle>{project.name}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          {project.description}
        </p>
        <div className="flex gap-2 mt-4">
          <Button 
            variant="outline" 
            size="sm"
            onClick={handleEdit}
            disabled={isLoading}
          >
            Edit
          </Button>
          {onDelete && (
            <Button 
              variant="destructive" 
              size="sm"
              onClick={() => onDelete(project.id)}
            >
              Delete
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Export with proper display name for debugging
ProjectCard.displayName = 'ProjectCard';
```

### Error Boundary Patterns
```typescript
'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>
            {this.state.error?.message || 'An unexpected error occurred'}
          </AlertDescription>
          <Button 
            variant="outline" 
            onClick={() => this.setState({ hasError: false })}
            className="mt-2"
          >
            Try again
          </Button>
        </Alert>
      );
    }

    return this.props.children;
  }
}

// Usage in components
<ErrorBoundary 
  fallback={<ProjectsErrorFallback />}
  onError={(error) => console.error('Projects error:', error)}
>
  <ProjectsList />
</ErrorBoundary>
```

### Custom Hooks Patterns
```typescript
import { useState, useEffect, useCallback } from 'react';
import { toast } from '@/components/ui/toast';
import type { Project } from '@/types/projects';

interface UseProjectsReturn {
  projects: Project[];
  loading: boolean;
  error: string | null;
  createProject: (project: Omit<Project, 'id'>) => Promise<Project>;
  updateProject: (id: number, updates: Partial<Project>) => Promise<Project>;
  deleteProject: (id: number) => Promise<void>;
  refreshProjects: () => Promise<void>;
}

export function useProjects(): UseProjectsReturn {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/projects');
      if (!response.ok) {
        throw new Error(`Failed to fetch projects: ${response.statusText}`);
      }
      
      const data = await response.json();
      setProjects(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch projects';
      setError(message);
      toast({
        title: 'Error',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  const createProject = useCallback(async (projectData: Omit<Project, 'id'>) => {
    const response = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(projectData),
    });

    if (!response.ok) {
      throw new Error('Failed to create project');
    }

    const newProject = await response.json();
    setProjects(prev => [...prev, newProject]);
    
    toast({
      title: 'Success',
      description: 'Project created successfully',
    });

    return newProject;
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  return {
    projects,
    loading,
    error,
    createProject,
    updateProject: useCallback(async (id: number, updates: Partial<Project>) => {
      // Implementation similar to createProject
    }, []),
    deleteProject: useCallback(async (id: number) => {
      // Implementation similar to createProject
    }, []),
    refreshProjects: fetchProjects,
  };
}
```

## Performance Optimization

### Bundle Optimization Strategies
Follow the established webpack configuration for optimal performance:

```typescript
// Heavy dependencies should be code-split automatically via next.config.js
// The following libraries are already optimized:
// - recharts (charts chunk)
// - @uiw/react-md-editor (markdown chunk)  
// - @radix-ui/* (radix-ui chunk)
// - lucide-react (icons chunk)

// Use dynamic imports for heavy operations
const processLargeDataset = async (data: any[]) => {
  // Dynamically import heavy processing library
  const { processData } = await import('@/utils/heavy-processing');
  return processData(data);
};

// Lazy load modals and dialogs
const LazyProjectModal = lazy(() => 
  import('./ProjectModal').then(m => ({ default: m.ProjectModal }))
);
```

### Performance Monitoring
Use the built-in performance monitoring utilities:

```typescript
import { trackComponentLoad, trackUserInteraction } from '@/utils/performance';

export function ProjectsList() {
  useEffect(() => {
    // Track component load time
    const stopTracking = trackComponentLoad('ProjectsList');
    return stopTracking;
  }, []);

  const handleProjectClick = (projectId: number) => {
    trackUserInteraction('project_click', { projectId });
    // Handle click logic
  };

  return (
    <div>
      {/* Component content */}
    </div>
  );
}
```

### Image and Asset Optimization
```typescript
import Image from 'next/image';

// Optimized image loading with Next.js
export function ProjectThumbnail({ src, alt, projectId }: Props) {
  return (
    <Image
      src={src}
      alt={alt}
      width={300}
      height={200}
      placeholder="blur"
      blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ..."
      priority={false} // Set true only for above-fold images
      className="rounded-md object-cover"
    />
  );
}
```

## API Integration Patterns

### SWR for Data Fetching
```typescript
import useSWR from 'swr';
import { fetcher } from '@/lib/api';

export function useProject(projectId: number) {
  const { data, error, mutate } = useSWR(
    projectId ? `/api/projects/${projectId}` : null,
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      dedupingInterval: 5000, // 5 seconds
    }
  );

  return {
    project: data,
    loading: !error && !data,
    error,
    mutate, // For manual revalidation
  };
}

// API utilities
export const api = {
  projects: {
    list: () => fetch('/api/projects').then(r => r.json()),
    get: (id: number) => fetch(`/api/projects/${id}`).then(r => r.json()),
    create: (data: Omit<Project, 'id'>) => 
      fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then(r => r.json()),
    update: (id: number, data: Partial<Project>) =>
      fetch(`/api/projects/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then(r => r.json()),
    delete: (id: number) =>
      fetch(`/api/projects/${id}`, { method: 'DELETE' }),
  },
};
```

### Error Handling in API Calls
```typescript
import { toast } from '@/components/ui/toast';

export async function handleApiCall<T>(
  apiCall: () => Promise<T>,
  options: {
    successMessage?: string;
    errorMessage?: string;
    onSuccess?: (data: T) => void;
    onError?: (error: Error) => void;
  } = {}
): Promise<T | null> {
  try {
    const data = await apiCall();
    
    if (options.successMessage) {
      toast({
        title: 'Success',
        description: options.successMessage,
      });
    }
    
    options.onSuccess?.(data);
    return data;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'An error occurred';
    
    toast({
      title: 'Error',
      description: options.errorMessage || message,
      variant: 'destructive',
    });
    
    options.onError?.(error as Error);
    return null;
  }
}

// Usage
const createProject = async (projectData: ProjectData) => {
  return handleApiCall(
    () => api.projects.create(projectData),
    {
      successMessage: 'Project created successfully',
      errorMessage: 'Failed to create project',
      onSuccess: (project) => {
        router.push(`/projects/${project.id}`);
      },
    }
  );
};
```

## Testing Patterns

### Component Testing with Lazy Loading
```typescript
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { testLazyComponent } from '@/test-utils/lazy-component-helpers';

// Testing lazy-loaded components
describe('LazyProjectWizard', () => {
  it('should load and render correctly', async () => {
    const { LazyProjectWizard } = await import('../index.lazy');
    
    await testLazyComponent(LazyProjectWizard, {
      fallback: 'Loading project wizard...',
      props: { onComplete: jest.fn() },
    });

    expect(screen.getByText('Create New Project')).toBeInTheDocument();
  });

  it('should handle loading states properly', async () => {
    const { LazyProjectWizard } = await import('../index.lazy');
    
    render(
      <Suspense fallback={<div>Loading...</div>}>
        <LazyProjectWizard />
      </Suspense>
    );

    // Should show fallback initially
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    
    // Should load actual component
    await waitFor(() => {
      expect(screen.getByText('Create New Project')).toBeInTheDocument();
    });
  });
});
```

### Hook Testing
```typescript
import { renderHook, waitFor } from '@testing-library/react';
import { useProjects } from '../useProjects';

// Mock fetch globally
global.fetch = jest.fn();

describe('useProjects', () => {
  beforeEach(() => {
    (fetch as jest.Mock).mockClear();
  });

  it('should fetch projects on mount', async () => {
    const mockProjects = [
      { id: 1, name: 'Test Project', status: 'active' },
    ];

    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => mockProjects,
    });

    const { result } = renderHook(() => useProjects());

    expect(result.current.loading).toBe(true);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.projects).toEqual(mockProjects);
    expect(result.current.error).toBeNull();
  });

  it('should handle API errors gracefully', async () => {
    (fetch as jest.Mock).mockRejectedValueOnce(new Error('API Error'));

    const { result } = renderHook(() => useProjects());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe('API Error');
    expect(result.current.projects).toEqual([]);
  });
});
```

### E2E Testing with Playwright
```typescript
import { test, expect } from '@playwright/test';

test.describe('Project Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/projects');
  });

  test('should create a new project', async ({ page }) => {
    // Click new project button
    await page.click('[data-testid="new-project-button"]');
    
    // Wait for wizard to load (lazy loaded)
    await expect(page.locator('[data-testid="project-wizard"]')).toBeVisible();
    
    // Fill project details
    await page.fill('[data-testid="project-name"]', 'Test Project');
    await page.fill('[data-testid="project-description"]', 'Test Description');
    
    // Submit form
    await page.click('[data-testid="submit-project"]');
    
    // Verify project appears in list
    await expect(page.locator('text=Test Project')).toBeVisible();
  });

  test('should handle loading states correctly', async ({ page }) => {
    // Navigate to projects page
    await page.goto('/projects');
    
    // Should show skeleton while loading
    await expect(page.locator('[data-testid="projects-skeleton"]')).toBeVisible();
    
    // Should show actual content after loading
    await expect(page.locator('[data-testid="projects-list"]')).toBeVisible();
    await expect(page.locator('[data-testid="projects-skeleton"]')).not.toBeVisible();
  });
});
```

## Accessibility & UI Guidelines

### ARIA and Accessibility Patterns
```typescript
import { forwardRef } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '@/lib/utils';

// Accessible modal component
const Modal = forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 bg-black/50" />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed left-[50%] top-[50%] translate-x-[-50%] translate-y-[-50%]",
        "w-full max-w-lg rounded-lg bg-white p-6 shadow-lg",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
        className
      )}
      {...props}
    >
      {children}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
));

Modal.displayName = 'Modal';

// Usage with proper ARIA labels
export function ProjectModal({ isOpen, onClose, project }: Props) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <Modal>
        <DialogTitle>
          {project ? 'Edit Project' : 'Create New Project'}
        </DialogTitle>
        <DialogDescription>
          {project ? 'Modify project details' : 'Enter details for your new project'}
        </DialogDescription>
        
        <form aria-label="Project form">
          <div className="space-y-4">
            <label htmlFor="project-name" className="block text-sm font-medium">
              Project Name
            </label>
            <input
              id="project-name"
              type="text"
              required
              aria-describedby="name-help"
              className="w-full rounded border p-2 focus:ring-2 focus:ring-blue-500"
            />
            <div id="name-help" className="text-sm text-gray-600">
              Enter a descriptive name for your project
            </div>
          </div>
        </form>
      </Modal>
    </Dialog>
  );
}
```

### Responsive Design Patterns
```typescript
import { cn } from '@/lib/utils';

export function ResponsiveGrid({ children, className }: Props) {
  return (
    <div className={cn(
      // Mobile: single column
      "grid grid-cols-1 gap-4",
      // Tablet: two columns
      "md:grid-cols-2 md:gap-6", 
      // Desktop: three columns
      "lg:grid-cols-3 lg:gap-8",
      // Large desktop: four columns
      "xl:grid-cols-4",
      className
    )}>
      {children}
    </div>
  );
}

// Responsive typography
export function ResponsiveText({ children, variant = 'body' }: Props) {
  const variants = {
    heading: "text-lg md:text-xl lg:text-2xl xl:text-3xl font-bold",
    subheading: "text-base md:text-lg lg:text-xl font-semibold", 
    body: "text-sm md:text-base lg:text-lg",
    caption: "text-xs md:text-sm lg:text-base text-gray-600",
  };

  return (
    <div className={variants[variant]}>
      {children}
    </div>
  );
}
```

## Build & Deployment

### Production Build Optimization
```bash
# Build with analysis
npm run build:analyze

# Check bundle size impact
npm run build && ls -la .next/static/chunks/

# Validate performance
npm run build && npm start
# Check Core Web Vitals in browser DevTools
```

### Environment Configuration
```typescript
// next.config.js optimizations are automatically applied
// Key optimizations include:
// - Code splitting for heavy libraries
// - Optimized package imports
// - Image optimization with AVIF/WebP
// - Bundle analysis capabilities

// Environment variables
const config = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000',
  isDevelopment: process.env.NODE_ENV === 'development',
  isProduction: process.env.NODE_ENV === 'production',
};

export default config;
```

### Performance Checklist
Before deploying frontend changes:

- [ ] Bundle size increase < 10% (check with `npm run build:analyze`)
- [ ] All lazy-loaded components have proper Suspense boundaries
- [ ] Error boundaries implemented for critical components
- [ ] Accessibility tested with screen reader
- [ ] Performance metrics tracked in development console
- [ ] Visual regression tests passing (`npx playwright test tests/visual/`)
- [ ] E2E tests covering critical user flows
- [ ] TypeScript compilation without errors
- [ ] ESLint validation passing

## Common Patterns & Anti-Patterns

### DO Use These Patterns
```typescript
// ✅ Lazy loading for heavy components
const LazyComponent = lazy(() => import('./HeavyComponent'));

// ✅ Proper error boundaries
<ErrorBoundary fallback={<ErrorFallback />}>
  <ComponentThatMightError />
</ErrorBoundary>

// ✅ SWR for server state management
const { data, error } = useSWR('/api/data', fetcher);

// ✅ Zustand for client state
const useStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));

// ✅ Performance monitoring
useEffect(() => {
  const stop = trackComponentLoad('ComponentName');
  return stop;
}, []);
```

### DON'T Use These Anti-Patterns
```typescript
// ❌ Direct imports of heavy components
// import { ProjectWizard } from './ProjectWizard';

// ❌ Missing Suspense boundaries
// <LazyComponent />  // Will cause errors

// ❌ Inefficient re-renders
// const handleClick = () => { /* inline handler */ };

// ❌ Missing error handling
// await fetch('/api/data');  // No try/catch

// ❌ Hardcoded API URLs
// fetch('http://localhost:8000/api/data');
```

This frontend development guide ensures optimal performance, maintainability, and user experience while following established React and Next.js best practices within the Echo ecosystem.