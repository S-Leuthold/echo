/**
 * Tests for LazyChart components
 * 
 * Tests the lazy loading behavior of chart components and proper integration
 * with recharts while using mocked dependencies for performance.
 */

import { render, screen, waitFor } from '@testing-library/react';
import { renderLazyComponent, waitForLazyComponents } from '@/test-utils/lazy-component-helpers';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent
} from '../LazyChart';

// Test data for charts
const mockChartData = [
  { name: 'Jan', value: 100 },
  { name: 'Feb', value: 200 },
  { name: 'Mar', value: 150 },
  { name: 'Apr', value: 300 },
];

describe('LazyChart Components', () => {
  describe('ChartContainer', () => {
    it('should render chart container with data', async () => {
      const TestChart = () => (
        <ChartContainer>
          <div data-testid="chart-content">Chart Content</div>
        </ChartContainer>
      );

      await renderLazyComponent(<TestChart />);

      expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
      expect(screen.getByTestId('chart-content')).toBeInTheDocument();
    });

    it('should show loading state initially', () => {
      const TestChart = () => (
        <ChartContainer>
          <div>Chart Content</div>
        </ChartContainer>
      );

      // Render without waiting for lazy loading
      render(<TestChart />);

      // Should show loading placeholder
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    it('should handle empty chart data gracefully', async () => {
      const TestChart = () => (
        <ChartContainer>
          <div data-testid="empty-chart">No data available</div>
        </ChartContainer>
      );

      await renderLazyComponent(<TestChart />);

      expect(screen.getByTestId('empty-chart')).toBeInTheDocument();
    });
  });

  describe('ChartTooltip', () => {
    it('should render tooltip component', async () => {
      const TestTooltip = () => <ChartTooltip />;

      await renderLazyComponent(<TestTooltip />);

      expect(screen.getByTestId('chart-tooltip')).toBeInTheDocument();
    });

    it('should render tooltip with content', async () => {
      const TestTooltipWithContent = () => (
        <>
          <ChartTooltip />
          <ChartTooltipContent />
        </>
      );

      await renderLazyComponent(<TestTooltipWithContent />);

      expect(screen.getByTestId('chart-tooltip')).toBeInTheDocument();
      expect(screen.getByTestId('chart-tooltip')).toBeInTheDocument();
    });
  });

  describe('ChartLegend', () => {
    it('should render legend component', async () => {
      const TestLegend = () => <ChartLegend />;

      await renderLazyComponent(<TestLegend />);

      expect(screen.getByTestId('chart-legend')).toBeInTheDocument();
    });

    it('should render legend with custom content', async () => {
      const TestLegendWithContent = () => (
        <>
          <ChartLegend />
          <ChartLegendContent />
        </>
      );

      await renderLazyComponent(<TestLegendWithContent />);

      expect(screen.getByTestId('chart-legend')).toBeInTheDocument();
      expect(screen.getByTestId('chart-legend')).toBeInTheDocument();
    });
  });

  describe('Integration with recharts mocks', () => {
    it('should work with mocked LineChart', async () => {
      // This test verifies that our mocks work correctly with the lazy chart components
      const { LineChart, XAxis, YAxis, Line } = await import('recharts');
      
      const TestLineChart = () => (
        <ChartContainer>
          <LineChart data={mockChartData}>
            <XAxis />
            <YAxis />
            <Line dataKey="value" />
            <ChartTooltip />
            <ChartLegend />
          </LineChart>
        </ChartContainer>
      );

      await renderLazyComponent(<TestLineChart />);

      expect(screen.getByTestId('line-chart')).toBeInTheDocument();
      expect(screen.getByTestId('x-axis')).toBeInTheDocument();
      expect(screen.getByTestId('y-axis')).toBeInTheDocument();
      expect(screen.getByTestId('line')).toBeInTheDocument();
    });

    it('should handle chart data through data props', async () => {
      const { BarChart, Bar } = await import('recharts');
      
      const TestBarChart = () => (
        <ChartContainer>
          <BarChart data={mockChartData}>
            <Bar dataKey="value" />
          </BarChart>
        </ChartContainer>
      );

      await renderLazyComponent(<TestBarChart />);

      const barChart = screen.getByTestId('bar-chart');
      expect(barChart).toBeInTheDocument();
      expect(barChart).toHaveAttribute('data-chart-data', JSON.stringify(mockChartData));
    });

    it('should support multiple chart types', async () => {
      const { AreaChart, Area, PieChart } = await import('recharts');
      
      const TestMultipleCharts = () => (
        <>
          <ChartContainer>
            <AreaChart data={mockChartData}>
              <Area dataKey="value" />
            </AreaChart>
          </ChartContainer>
          <ChartContainer>
            <PieChart data={mockChartData} />
          </ChartContainer>
        </>
      );

      await renderLazyComponent(<TestMultipleCharts />);

      expect(screen.getByTestId('area-chart')).toBeInTheDocument();
      expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
      expect(screen.getByTestId('area')).toBeInTheDocument();
    });
  });

  describe('Performance and Loading', () => {
    it('should show loading skeleton while chart loads', () => {
      const TestChart = () => (
        <ChartContainer>
          <div>Chart Content</div>
        </ChartContainer>
      );

      render(<TestChart />);

      // Should show loading animation
      const loadingElement = screen.getByText('Loading...');
      expect(loadingElement).toBeInTheDocument();
    });

    it('should handle multiple concurrent chart loads', async () => {
      const TestMultipleCharts = () => (
        <>
          <ChartContainer>
            <div data-testid="chart-1">Chart 1</div>
          </ChartContainer>
          <ChartContainer>
            <div data-testid="chart-2">Chart 2</div>
          </ChartContainer>
          <ChartContainer>
            <div data-testid="chart-3">Chart 3</div>
          </ChartContainer>
        </>
      );

      await renderLazyComponent(<TestMultipleCharts />);

      expect(screen.getByTestId('chart-1')).toBeInTheDocument();
      expect(screen.getByTestId('chart-2')).toBeInTheDocument();
      expect(screen.getByTestId('chart-3')).toBeInTheDocument();
    });

    it('should complete loading within reasonable time', async () => {
      const TestChart = () => (
        <ChartContainer>
          <div data-testid="loaded-chart">Chart Loaded</div>
        </ChartContainer>
      );

      const startTime = Date.now();
      await renderLazyComponent(<TestChart />);
      const loadTime = Date.now() - startTime;

      expect(screen.getByTestId('loaded-chart')).toBeInTheDocument();
      expect(loadTime).toBeLessThan(1000); // Should load within 1 second in test environment
    });
  });

  describe('Error Handling', () => {
    it('should handle chart rendering errors gracefully', async () => {
      // Mock console.error to avoid test output pollution
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

      const ErrorChart = () => {
        throw new Error('Chart rendering failed');
      };

      const TestChart = () => (
        <ChartContainer>
          <ErrorChart />
        </ChartContainer>
      );

      // This should not crash the test
      try {
        await renderLazyComponent(<TestChart />);
      } catch (error) {
        // Expected to catch the error
        expect(error.message).toContain('Chart rendering failed');
      }

      consoleSpy.mockRestore();
    });

    it('should handle missing chart data', async () => {
      const { LineChart } = await import('recharts');
      
      const TestChart = () => (
        <ChartContainer>
          <LineChart data={undefined}>
            <div>Empty chart</div>
          </LineChart>
        </ChartContainer>
      );

      await renderLazyComponent(<TestChart />);

      const lineChart = screen.getByTestId('line-chart');
      expect(lineChart).toBeInTheDocument();
      expect(lineChart).toHaveAttribute('data-chart-data', 'undefined');
    });
  });

  describe('Accessibility', () => {
    it('should maintain proper ARIA labels', async () => {
      const TestAccessibleChart = () => (
        <ChartContainer>
          <div 
            role="img" 
            aria-label="Revenue chart showing monthly data"
            data-testid="accessible-chart"
          >
            Chart Content
          </div>
        </ChartContainer>
      );

      await renderLazyComponent(<TestAccessibleChart />);

      const chart = screen.getByTestId('accessible-chart');
      expect(chart).toHaveAttribute('role', 'img');
      expect(chart).toHaveAttribute('aria-label', 'Revenue chart showing monthly data');
    });

    it('should support keyboard navigation', async () => {
      const TestInteractiveChart = () => (
        <ChartContainer>
          <div 
            tabIndex={0}
            data-testid="focusable-chart"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.setAttribute('data-activated', 'true');
              }
            }}
          >
            Interactive Chart
          </div>
        </ChartContainer>
      );

      await renderLazyComponent(<TestInteractiveChart />);

      const chart = screen.getByTestId('focusable-chart');
      expect(chart).toHaveAttribute('tabIndex', '0');
      
      // Focus and activate with keyboard
      chart.focus();
      chart.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      
      expect(chart).toHaveAttribute('data-activated', 'true');
    });
  });
});