/**
 * Performance monitoring utilities
 * 
 * Tracks bundle loading performance and provides metrics for optimization.
 */

// Performance markers for tracking component loading
export const PerformanceMarkers = {
  // Component loading markers
  MARKDOWN_EDITOR_START: 'markdown-editor-load-start',
  MARKDOWN_EDITOR_END: 'markdown-editor-load-end',
  CHART_COMPONENTS_START: 'chart-components-load-start',
  CHART_COMPONENTS_END: 'chart-components-load-end',
  PROJECT_WIZARD_START: 'project-wizard-load-start',
  PROJECT_WIZARD_END: 'project-wizard-load-end',
  VISUALIZATION_START: 'visualization-load-start',
  VISUALIZATION_END: 'visualization-load-end',
  
  // Page loading markers
  PAGE_INTERACTIVE: 'page-interactive',
  INITIAL_BUNDLE_LOADED: 'initial-bundle-loaded',
} as const;

/**
 * Mark the start of a performance measurement
 */
export function markStart(markerName: string): void {
  if (typeof window !== 'undefined' && window.performance && window.performance.mark) {
    try {
      window.performance.mark(markerName);
    } catch (error) {
      // Silently fail in environments where performance API is limited
    }
  }
}

/**
 * Mark the end of a performance measurement and optionally log the duration
 */
export function markEnd(markerName: string, logToConsole = false): number | null {
  if (typeof window !== 'undefined' && window.performance) {
    try {
      window.performance.mark(markerName);
      
      // Try to find a corresponding start marker
      const startMarkerName = markerName.replace('-end', '-start');
      const entries = window.performance.getEntriesByName(startMarkerName);
      
      if (entries.length > 0) {
        const startEntry = entries[entries.length - 1]; // Get most recent
        const endEntries = window.performance.getEntriesByName(markerName);
        const endEntry = endEntries[endEntries.length - 1];
        
        const duration = endEntry.startTime - startEntry.startTime;
        
        if (logToConsole) {
          console.log(`⚡ Performance: ${startMarkerName.replace('-start', '')} loaded in ${duration.toFixed(2)}ms`);
        }
        
        return duration;
      }
    } catch (error) {
      // Silently fail
    }
  }
  
  return null;
}

/**
 * Get performance metrics for bundle loading
 */
export function getBundleLoadingMetrics(): Record<string, number> {
  if (typeof window === 'undefined' || !window.performance) {
    return {};
  }

  const metrics: Record<string, number> = {};

  try {
    // Get navigation timing
    const navigation = window.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    if (navigation) {
      metrics.firstContentfulPaint = navigation.loadEventEnd - navigation.fetchStart;
      metrics.domContentLoaded = navigation.domContentLoadedEventEnd - navigation.fetchStart;
      metrics.loadComplete = navigation.loadEventEnd - navigation.fetchStart;
    }

    // Get resource loading metrics
    const resources = window.performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    
    // Calculate bundle sizes and loading times
    const jsResources = resources.filter(r => r.name.includes('.js'));
    const cssResources = resources.filter(r => r.name.includes('.css'));
    
    metrics.totalJsLoadTime = jsResources.reduce((total, resource) => 
      total + (resource.loadEnd - resource.fetchStart), 0);
    
    metrics.totalCssLoadTime = cssResources.reduce((total, resource) => 
      total + (resource.loadEnd - resource.fetchStart), 0);
    
    metrics.jsResourceCount = jsResources.length;
    metrics.cssResourceCount = cssResources.length;
    
    // Get lazy loading component metrics
    const componentLoadTimes = [
      'markdown-editor',
      'chart-components',
      'project-wizard',
      'visualization'
    ];
    
    componentLoadTimes.forEach(component => {
      const startMarker = `${component}-load-start`;
      const endMarker = `${component}-load-end`;
      
      const startEntries = window.performance.getEntriesByName(startMarker);
      const endEntries = window.performance.getEntriesByName(endMarker);
      
      if (startEntries.length > 0 && endEntries.length > 0) {
        metrics[`${component}LoadTime`] = endEntries[0].startTime - startEntries[0].startTime;
      }
    });
    
  } catch (error) {
    console.warn('Failed to collect performance metrics:', error);
  }

  return metrics;
}

/**
 * Log performance summary to console (development mode only)
 */
export function logPerformanceSummary(): void {
  if (process.env.NODE_ENV !== 'development') {
    return;
  }

  setTimeout(() => {
    const metrics = getBundleLoadingMetrics();
    
    if (Object.keys(metrics).length === 0) {
      return;
    }

    console.group('⚡ Performance Summary');
    
    if (metrics.firstContentfulPaint) {
      console.log(`First Contentful Paint: ${metrics.firstContentfulPaint.toFixed(2)}ms`);
    }
    
    if (metrics.domContentLoaded) {
      console.log(`DOM Content Loaded: ${metrics.domContentLoaded.toFixed(2)}ms`);
    }
    
    if (metrics.loadComplete) {
      console.log(`Load Complete: ${metrics.loadComplete.toFixed(2)}ms`);
    }
    
    if (metrics.jsResourceCount) {
      console.log(`JS Resources: ${metrics.jsResourceCount} files (${metrics.totalJsLoadTime.toFixed(2)}ms total)`);
    }
    
    if (metrics.cssResourceCount) {
      console.log(`CSS Resources: ${metrics.cssResourceCount} files (${metrics.totalCssLoadTime.toFixed(2)}ms total)`);
    }
    
    // Log lazy-loaded component metrics
    const lazyMetrics = Object.entries(metrics).filter(([key]) => key.includes('LoadTime'));
    if (lazyMetrics.length > 0) {
      console.log('Lazy-loaded components:');
      lazyMetrics.forEach(([key, value]) => {
        const componentName = key.replace('LoadTime', '').replace(/([A-Z])/g, ' $1').trim();
        console.log(`  ${componentName}: ${value.toFixed(2)}ms`);
      });
    }
    
    console.groupEnd();
  }, 2000);
}

/**
 * Initialize performance monitoring
 */
export function initPerformanceMonitoring(): void {
  if (typeof window !== 'undefined') {
    // Mark when the initial bundle is loaded
    markStart(PerformanceMarkers.INITIAL_BUNDLE_LOADED);
    
    // Log summary after page load
    if (document.readyState === 'loading') {
      window.addEventListener('load', logPerformanceSummary);
    } else {
      logPerformanceSummary();
    }
  }
}