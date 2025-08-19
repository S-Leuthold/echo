/**
 * Integration tests for lazy-loaded components
 * 
 * Tests that the lazy loading setup works correctly with mocked dependencies.
 * This is a comprehensive test that validates our mock configuration.
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('Lazy Component Integration Tests', () => {
  describe('Recharts Mock Integration', () => {
    it('should render chart components with mocked recharts', async () => {
      // Dynamically import recharts to test the mock
      const recharts = await import('recharts');
      const { LineChart, XAxis, YAxis, Line, ResponsiveContainer } = recharts;

      const mockData = [
        { name: 'Jan', value: 100 },
        { name: 'Feb', value: 200 },
      ];

      const TestChart = () => (
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={mockData}>
            <XAxis />
            <YAxis />
            <Line dataKey="value" />
          </LineChart>
        </ResponsiveContainer>
      );

      render(<TestChart />);

      expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
      expect(screen.getByTestId('line-chart')).toBeInTheDocument();
      expect(screen.getByTestId('x-axis')).toBeInTheDocument();
      expect(screen.getByTestId('y-axis')).toBeInTheDocument();
      expect(screen.getByTestId('line')).toBeInTheDocument();
    });

    it('should pass chart data through mock components', async () => {
      const recharts = await import('recharts');
      const { BarChart, Bar } = recharts;

      const mockData = [{ name: 'Test', value: 42 }];

      const TestChart = () => (
        <BarChart data={mockData}>
          <Bar dataKey="value" />
        </BarChart>
      );

      render(<TestChart />);

      const barChart = screen.getByTestId('bar-chart');
      expect(barChart).toHaveAttribute('data-chart-data', JSON.stringify(mockData));
    });
  });

  describe('Markdown Editor Mock Integration', () => {
    it('should render markdown editor with mocked @uiw/react-md-editor', async () => {
      // Dynamically import the mocked markdown editor
      const mdEditor = await import('@uiw/react-md-editor');
      const MarkdownEditor = mdEditor.default;

      const props = {
        value: '# Hello World',
        onChange: jest.fn(),
        placeholder: 'Enter markdown...',
      };

      render(<MarkdownEditor {...props} />);

      expect(screen.getByTestId('markdown-editor')).toBeInTheDocument();
      expect(screen.getByTestId('markdown-toolbar')).toBeInTheDocument();
      expect(screen.getByTestId('markdown-textarea')).toBeInTheDocument();
      expect(screen.getByTestId('markdown-preview')).toBeInTheDocument();
    });

    it('should handle markdown editor interactions', async () => {
      const user = userEvent.setup();
      const mdEditor = await import('@uiw/react-md-editor');
      const MarkdownEditor = mdEditor.default;

      const onChange = jest.fn();
      const props = {
        value: '',
        onChange,
        placeholder: 'Type here...',
      };

      render(<MarkdownEditor {...props} />);

      const textarea = screen.getByTestId('markdown-textarea');
      await user.type(textarea, 'Hello World');

      expect(onChange).toHaveBeenCalled();
    });
  });

  describe('Performance Monitoring Mock Integration', () => {
    it('should have mocked performance API available', () => {
      expect(window.performance).toBeDefined();
      expect(window.performance.mark).toBeDefined();
      expect(window.performance.getEntriesByName).toBeDefined();
      expect(window.performance.getEntriesByType).toBeDefined();
    });

    it('should track performance markers', () => {
      const markSpy = jest.spyOn(window.performance, 'mark');
      
      window.performance.mark('test-marker');
      
      expect(markSpy).toHaveBeenCalledWith('test-marker');
    });
  });

  describe('Next.js Dynamic Import Mock', () => {
    it('should have dynamic import mock configured', () => {
      // Verify that next/dynamic is mocked
      expect(require('next/dynamic')).toBeDefined();
      expect(typeof require('next/dynamic')).toBe('function');
    });
  });

  describe('SWR Mock Integration', () => {
    it('should have SWR properly mocked', () => {
      const swr = require('swr');
      expect(swr.default).toBeDefined();
      expect(typeof swr.default).toBe('function');
    });
  });

  describe('Browser API Mocks', () => {
    it('should have ResizeObserver mocked', () => {
      expect(global.ResizeObserver).toBeDefined();
      
      const observer = new ResizeObserver(jest.fn());
      expect(observer.observe).toBeDefined();
      expect(observer.unobserve).toBeDefined();
      expect(observer.disconnect).toBeDefined();
    });

    it('should have IntersectionObserver mocked', () => {
      expect(global.IntersectionObserver).toBeDefined();
      
      const observer = new IntersectionObserver(jest.fn());
      expect(observer.observe).toBeDefined();
      expect(observer.unobserve).toBeDefined();
      expect(observer.disconnect).toBeDefined();
    });

    it('should have matchMedia mocked', () => {
      expect(window.matchMedia).toBeDefined();
      
      const mediaQuery = window.matchMedia('(min-width: 768px)');
      expect(mediaQuery.matches).toBeDefined();
      expect(mediaQuery.addEventListener).toBeDefined();
      expect(mediaQuery.removeEventListener).toBeDefined();
    });

    it('should have fetch mocked', () => {
      expect(global.fetch).toBeDefined();
      expect(typeof global.fetch).toBe('function');
    });
  });

  describe('Mock Component Behavior Validation', () => {
    it('should maintain consistent mock component structure for charts', async () => {
      const recharts = await import('recharts');
      const { PieChart, Cell, Tooltip, Legend } = recharts;

      const TestChart = () => (
        <PieChart data={[]}>
          <Cell fill="#8884d8" />
          <Tooltip />
          <Legend />
        </PieChart>
      );

      render(<TestChart />);

      // All components should render as mock divs with expected test IDs
      expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
      expect(screen.getByTestId('cell')).toBeInTheDocument();
      expect(screen.getByTestId('chart-tooltip')).toBeInTheDocument();
      expect(screen.getByTestId('chart-legend')).toBeInTheDocument();
    });

    it('should handle edge cases in mocked components', async () => {
      const recharts = await import('recharts');
      const { AreaChart, Area } = recharts;

      // Test with undefined/null data
      const TestChart = () => (
        <AreaChart data={null}>
          <Area dataKey="value" />
        </AreaChart>
      );

      render(<TestChart />);

      const chart = screen.getByTestId('area-chart');
      expect(chart).toBeInTheDocument();
      expect(chart).toHaveAttribute('data-chart-data', 'null');
    });
  });

  describe('Test Environment Validation', () => {
    it('should be running in test environment', () => {
      expect(process.env.NODE_ENV).toBe('test');
    });

    it('should have DOM testing library matchers available', () => {
      const element = document.createElement('div');
      element.setAttribute('data-testid', 'test-element');
      document.body.appendChild(element);

      expect(screen.getByTestId('test-element')).toBeInTheDocument();
      
      document.body.removeChild(element);
    });
  });
});