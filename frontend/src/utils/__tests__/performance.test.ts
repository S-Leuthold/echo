/**
 * Tests for performance monitoring utilities
 * 
 * Tests the performance tracking functionality including markers,
 * metrics collection, and performance reporting for lazy-loaded components.
 */

import {
  PerformanceMarkers,
  markStart,
  markEnd,
  getBundleLoadingMetrics,
  logPerformanceSummary,
  initPerformanceMonitoring
} from '../performance';
import { mockPerformanceAPI } from '@/test-utils/lazy-component-helpers';

describe('Performance Monitoring Utilities', () => {
  let performanceMock: ReturnType<typeof mockPerformanceAPI>;
  let consoleSpy: jest.SpyInstance;

  beforeEach(() => {
    performanceMock = mockPerformanceAPI();
    consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.clearAllMocks();
  });

  afterEach(() => {
    performanceMock.restore();
    consoleSpy.mockRestore();
  });

  describe('Performance Markers', () => {
    it('should contain all expected marker constants', () => {
      expect(PerformanceMarkers.MARKDOWN_EDITOR_START).toBe('markdown-editor-load-start');
      expect(PerformanceMarkers.MARKDOWN_EDITOR_END).toBe('markdown-editor-load-end');
      expect(PerformanceMarkers.CHART_COMPONENTS_START).toBe('chart-components-load-start');
      expect(PerformanceMarkers.CHART_COMPONENTS_END).toBe('chart-components-load-end');
      expect(PerformanceMarkers.PROJECT_WIZARD_START).toBe('project-wizard-load-start');
      expect(PerformanceMarkers.PROJECT_WIZARD_END).toBe('project-wizard-load-end');
      expect(PerformanceMarkers.VISUALIZATION_START).toBe('visualization-load-start');
      expect(PerformanceMarkers.VISUALIZATION_END).toBe('visualization-load-end');
      expect(PerformanceMarkers.PAGE_INTERACTIVE).toBe('page-interactive');
      expect(PerformanceMarkers.INITIAL_BUNDLE_LOADED).toBe('initial-bundle-loaded');
    });
  });

  describe('markStart function', () => {
    it('should call performance.mark with correct marker name', () => {
      markStart('test-marker');
      
      expect(window.performance.mark).toHaveBeenCalledWith('test-marker');
    });

    it('should handle performance API not being available', () => {
      // Override performance to be undefined
      Object.defineProperty(window, 'performance', {
        writable: true,
        value: undefined,
      });

      expect(() => markStart('test-marker')).not.toThrow();
      performanceMock.restore();
    });

    it('should handle performance.mark throwing error', () => {
      (window.performance.mark as jest.Mock).mockImplementation(() => {
        throw new Error('Mark failed');
      });

      expect(() => markStart('test-marker')).not.toThrow();
    });

    it('should work in server-side environment', () => {
      // Mock window being undefined
      const originalWindow = window;
      (global as any).window = undefined;

      expect(() => markStart('test-marker')).not.toThrow();
      
      (global as any).window = originalWindow;
    });
  });

  describe('markEnd function', () => {
    beforeEach(() => {
      // Setup mock to return performance entries
      (window.performance.getEntriesByName as jest.Mock).mockImplementation((name) => {
        if (name.includes('-start')) {
          return [{ startTime: 100 }];
        }
        if (name.includes('-end')) {
          return [{ startTime: 250 }];
        }
        return [];
      });
    });

    it('should mark end and calculate duration', () => {
      const duration = markEnd('test-load-end');
      
      expect(window.performance.mark).toHaveBeenCalledWith('test-load-end');
      expect(duration).toBe(150); // 250 - 100
    });

    it('should log to console when requested', () => {
      markEnd('test-load-end', true);
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('⚡ Performance: test-load loaded in 150.00ms')
      );
    });

    it('should return null when no start marker found', () => {
      (window.performance.getEntriesByName as jest.Mock).mockReturnValue([]);
      
      const duration = markEnd('missing-end');
      
      expect(duration).toBeNull();
    });

    it('should handle performance API not being available', () => {
      Object.defineProperty(window, 'performance', {
        writable: true,
        value: undefined,
      });

      const duration = markEnd('test-marker');
      expect(duration).toBeNull();
      performanceMock.restore();
    });

    it('should handle errors gracefully', () => {
      (window.performance.mark as jest.Mock).mockImplementation(() => {
        throw new Error('Mark failed');
      });

      const duration = markEnd('test-marker');
      expect(duration).toBeNull();
    });
  });

  describe('getBundleLoadingMetrics function', () => {
    beforeEach(() => {
      // Mock navigation timing
      (window.performance.getEntriesByType as jest.Mock).mockImplementation((type) => {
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
            { name: 'chunk.js', fetchStart: 0, loadEnd: 150 },
            { name: 'styles.css', fetchStart: 0, loadEnd: 100 },
          ];
        }
        return [];
      });

      // Mock component load markers
      (window.performance.getEntriesByName as jest.Mock).mockImplementation((name) => {
        const markers = {
          'markdown-editor-load-start': [{ startTime: 100 }],
          'markdown-editor-load-end': [{ startTime: 250 }],
          'chart-components-load-start': [{ startTime: 200 }],
          'chart-components-load-end': [{ startTime: 300 }],
        };
        return markers[name] || [];
      });
    });

    it('should collect navigation timing metrics', () => {
      const metrics = getBundleLoadingMetrics();

      expect(metrics.firstContentfulPaint).toBe(1000);
      expect(metrics.domContentLoaded).toBe(500);
      expect(metrics.loadComplete).toBe(1000);
    });

    it('should collect resource loading metrics', () => {
      const metrics = getBundleLoadingMetrics();

      expect(metrics.totalJsLoadTime).toBe(350); // 200 + 150
      expect(metrics.totalCssLoadTime).toBe(100);
      expect(metrics.jsResourceCount).toBe(2);
      expect(metrics.cssResourceCount).toBe(1);
    });

    it('should collect lazy component load times', () => {
      const metrics = getBundleLoadingMetrics();

      expect(metrics['markdown-editorLoadTime']).toBe(150); // 250 - 100
      expect(metrics['chart-componentsLoadTime']).toBe(100); // 300 - 200
    });

    it('should handle missing performance API', () => {
      Object.defineProperty(window, 'performance', {
        writable: true,
        value: undefined,
      });

      const metrics = getBundleLoadingMetrics();
      expect(metrics).toEqual({});
      performanceMock.restore();
    });

    it('should handle errors in metrics collection', () => {
      (window.performance.getEntriesByType as jest.Mock).mockImplementation(() => {
        throw new Error('Failed to get entries');
      });

      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const metrics = getBundleLoadingMetrics();

      expect(consoleSpy).toHaveBeenCalledWith('Failed to collect performance metrics:', expect.any(Error));
      expect(metrics).toEqual({});

      consoleSpy.mockRestore();
    });

    it('should handle missing navigation timing', () => {
      (window.performance.getEntriesByType as jest.Mock).mockImplementation((type) => {
        if (type === 'resource') {
          return [{ name: 'app.js', fetchStart: 0, loadEnd: 200 }];
        }
        return [];
      });

      const metrics = getBundleLoadingMetrics();
      
      expect(metrics.firstContentfulPaint).toBeUndefined();
      expect(metrics.totalJsLoadTime).toBe(200);
    });
  });

  describe('logPerformanceSummary function', () => {
    const groupSpy = jest.fn();
    const groupEndSpy = jest.fn();

    beforeEach(() => {
      jest.spyOn(console, 'group').mockImplementation(groupSpy);
      jest.spyOn(console, 'groupEnd').mockImplementation(groupEndSpy);
      
      // Mock setTimeout to execute immediately in tests
      jest.spyOn(global, 'setTimeout').mockImplementation((callback) => {
        callback();
        return 0 as any;
      });
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should log performance summary in development mode', () => {
      // Set to development mode
      process.env.NODE_ENV = 'development';

      logPerformanceSummary();

      expect(groupSpy).toHaveBeenCalledWith('⚡ Performance Summary');
      expect(groupEndSpy).toHaveBeenCalled();
      expect(consoleSpy).toHaveBeenCalled();
    });

    it('should not log in production mode', () => {
      process.env.NODE_ENV = 'production';

      logPerformanceSummary();

      expect(groupSpy).not.toHaveBeenCalled();
      expect(consoleSpy).not.toHaveBeenCalled();
    });

    it('should handle empty metrics gracefully', () => {
      process.env.NODE_ENV = 'development';
      
      // Mock getBundleLoadingMetrics to return empty object
      jest.doMock('../performance', () => ({
        ...jest.requireActual('../performance'),
        getBundleLoadingMetrics: () => ({}),
      }));

      logPerformanceSummary();

      // With empty metrics, should still create group but with minimal content
      expect(groupSpy).toHaveBeenCalledWith('⚡ Performance Summary');
    });
  });

  describe('initPerformanceMonitoring function', () => {
    it('should mark initial bundle loaded', () => {
      initPerformanceMonitoring();

      expect(window.performance.mark).toHaveBeenCalledWith('initial-bundle-loaded');
    });

    it('should set up load event listener when document is loading', () => {
      Object.defineProperty(document, 'readyState', {
        writable: true,
        value: 'loading',
      });

      const addEventListenerSpy = jest.spyOn(window, 'addEventListener');
      
      initPerformanceMonitoring();

      expect(addEventListenerSpy).toHaveBeenCalledWith('load', expect.any(Function));
      
      addEventListenerSpy.mockRestore();
    });

    it('should call logPerformanceSummary immediately when document is ready', () => {
      Object.defineProperty(document, 'readyState', {
        writable: true,
        value: 'complete',
      });

      // Mock setTimeout to verify it's called
      const setTimeoutSpy = jest.spyOn(global, 'setTimeout').mockImplementation((fn) => {
        fn(); // Execute immediately
        return 0 as any;
      });

      initPerformanceMonitoring();

      // Should call setTimeout since document is already loaded
      expect(setTimeoutSpy).toHaveBeenCalled();
      
      setTimeoutSpy.mockRestore();
    });

    it('should handle server-side environment', () => {
      const originalWindow = window;
      (global as any).window = undefined;

      expect(() => initPerformanceMonitoring()).not.toThrow();
      
      (global as any).window = originalWindow;
    });
  });

  describe('Integration Tests', () => {
    it('should track complete component loading lifecycle', () => {
      // Start component loading
      markStart(PerformanceMarkers.MARKDOWN_EDITOR_START);
      
      // Simulate some loading time
      setTimeout(() => {
        markEnd(PerformanceMarkers.MARKDOWN_EDITOR_END, true);
      }, 100);

      expect(window.performance.mark).toHaveBeenCalledWith(PerformanceMarkers.MARKDOWN_EDITOR_START);
    });

    it('should collect comprehensive metrics', () => {
      // Initialize monitoring
      initPerformanceMonitoring();
      
      // Mark some component loads
      markStart('test-component-load-start');
      markEnd('test-component-load-end');
      
      // Get metrics
      const metrics = getBundleLoadingMetrics();
      
      expect(metrics).toBeDefined();
      expect(typeof metrics).toBe('object');
    });
  });
});