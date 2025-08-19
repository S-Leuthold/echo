/**
 * Test utilities for lazy-loaded components
 * 
 * Provides helpers for testing components that use React.lazy and dynamic imports,
 * including proper async rendering and error handling.
 */

import { render, RenderOptions, waitFor, screen } from '@testing-library/react';
import { ReactElement, Suspense } from 'react';

// Mock dynamic imports for testing
export const mockDynamicImport = <T,>(component: T): Promise<{ default: T }> => {
  return Promise.resolve({ default: component });
};

/**
 * Render a lazy component wrapped in Suspense with fallback
 */
export interface LazyRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  fallback?: ReactElement;
  errorBoundary?: ReactElement;
}

export const renderLazyComponent = async (
  ui: ReactElement,
  options: LazyRenderOptions = {}
) => {
  const { fallback = <div>Loading...</div>, ...renderOptions } = options;

  const Wrapper = ({ children }: { children: ReactElement }) => (
    <Suspense fallback={fallback}>
      {children}
    </Suspense>
  );

  const result = render(ui, {
    wrapper: Wrapper,
    ...renderOptions,
  });

  // Wait for lazy component to load
  await waitFor(() => {
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  });

  return result;
};

/**
 * Test helper for lazy components that might fail to load
 */
export const renderLazyComponentWithError = async (
  ui: ReactElement,
  options: LazyRenderOptions = {}
) => {
  const { fallback = <div>Loading...</div>, ...renderOptions } = options;

  // Create a component that will throw an error
  const ErrorComponent = () => {
    throw new Error('Failed to load component');
  };

  const Wrapper = ({ children }: { children: ReactElement }) => (
    <Suspense fallback={fallback}>
      {children}
    </Suspense>
  );

  const result = render(<ErrorComponent />, {
    wrapper: Wrapper,
    ...renderOptions,
  });

  return result;
};

/**
 * Mock Next.js dynamic import function for testing
 */
export const createMockDynamic = () => {
  const mockDynamic = jest.fn();
  
  // Setup default behavior
  mockDynamic.mockImplementation((importFunction: () => Promise<any>, options: any = {}) => {
    // Return a component that renders immediately for testing
    const MockComponent = (props: any) => {
      if (options.loading && options.ssr === false) {
        // Simulate loading state briefly
        return options.loading();
      }
      // Simulate loaded component
      return <div data-testid="mock-dynamic-component">Dynamic Component</div>;
    };

    return MockComponent;
  });

  return mockDynamic;
};

/**
 * Wait for all lazy components to load in a test
 */
export const waitForLazyComponents = async (timeout = 5000) => {
  await waitFor(
    () => {
      // Check that no loading states are present
      const loadingElements = screen.queryAllByText(/loading/i);
      const pulseElements = screen.queryAllByText(/animate-pulse/);
      
      expect(loadingElements).toHaveLength(0);
      expect(pulseElements).toHaveLength(0);
    },
    { timeout }
  );
};

/**
 * Create a mock component that simulates heavy dependencies
 */
export const createMockHeavyComponent = (name: string, delay = 100) => {
  const MockHeavyComponent = (props: any) => {
    return <div data-testid={`mock-${name.toLowerCase()}`}>{name} Component</div>;
  };

  // Add delay to simulate loading time
  if (delay > 0) {
    return new Promise(resolve => {
      setTimeout(() => resolve({ default: MockHeavyComponent }), delay);
    });
  }

  return { default: MockHeavyComponent };
};

/**
 * Performance testing utilities
 */
export const measureComponentLoadTime = async (renderFunction: () => Promise<any>) => {
  const startTime = performance.now();
  await renderFunction();
  const endTime = performance.now();
  
  return endTime - startTime;
};

/**
 * Mock performance API for testing performance utilities
 */
export const mockPerformanceAPI = () => {
  const originalPerformance = window.performance;
  
  const mockMarks: { [key: string]: number } = {};
  
  const mockPerformance = {
    ...originalPerformance,
    mark: jest.fn((name: string) => {
      mockMarks[name] = Date.now();
    }),
    getEntriesByName: jest.fn((name: string) => {
      const timestamp = mockMarks[name];
      return timestamp ? [{ startTime: timestamp }] : [];
    }),
    getEntriesByType: jest.fn((type: string) => {
      if (type === 'navigation') {
        return [{
          fetchStart: 0,
          loadEventEnd: 1000,
          domContentLoadedEventEnd: 500,
        }];
      }
      if (type === 'resource') {
        return [
          { name: 'app.js', fetchStart: 0, loadEnd: 200 },
          { name: 'styles.css', fetchStart: 0, loadEnd: 100 },
        ];
      }
      return [];
    }),
  };

  Object.defineProperty(window, 'performance', {
    writable: true,
    value: mockPerformance,
  });

  return {
    restore: () => {
      Object.defineProperty(window, 'performance', {
        writable: true,
        value: originalPerformance,
      });
    },
    getMockMarks: () => mockMarks,
  };
};