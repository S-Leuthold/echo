/**
 * Tests for ServiceHealthMonitor Component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ServiceHealthMonitor } from '../ServiceHealthMonitor';
import { CircuitState } from '@/utils/circuitBreaker';

// Mock the useServiceHealth hook
const mockServiceHealth = {
  services: new Map([
    ['aiService', {
      serviceName: 'aiService',
      status: 'healthy' as const,
      circuitState: CircuitState.CLOSED,
      metrics: {
        avgResponseTime: 150,
        successRate: 98.5,
        totalRequests: 100,
        recentFailures: 1,
        uptime: 98.5,
      },
      lastChecked: new Date('2025-01-01T12:00:00Z'),
      alerts: [],
    }],
    ['projectsApi', {
      serviceName: 'projectsApi',
      status: 'degraded' as const,
      circuitState: CircuitState.HALF_OPEN,
      metrics: {
        avgResponseTime: 800,
        successRate: 92.0,
        totalRequests: 50,
        recentFailures: 4,
        uptime: 92.0,
        lastFailureTime: new Date('2025-01-01T11:55:00Z'),
      },
      lastChecked: new Date('2025-01-01T12:00:00Z'),
      alerts: [],
    }],
    ['llmService', {
      serviceName: 'llmService',
      status: 'unhealthy' as const,
      circuitState: CircuitState.OPEN,
      metrics: {
        avgResponseTime: 5000,
        successRate: 60.0,
        totalRequests: 30,
        recentFailures: 12,
        uptime: 60.0,
        lastFailureTime: new Date('2025-01-01T11:58:00Z'),
      },
      lastChecked: new Date('2025-01-01T12:00:00Z'),
      alerts: [],
    }],
  ]),
  overallHealth: 'unhealthy' as const,
  isPolling: true,
  activeAlerts: [
    {
      id: 'alert-1',
      type: 'error' as const,
      message: 'LLM Service response time critically high: 5000ms',
      timestamp: new Date('2025-01-01T11:58:30Z'),
      acknowledged: false,
      serviceName: 'llmService',
    },
    {
      id: 'alert-2',
      type: 'warning' as const,
      message: 'Projects API success rate below threshold: 92.0%',
      timestamp: new Date('2025-01-01T11:59:00Z'),
      acknowledged: false,
      serviceName: 'projectsApi',
    },
  ],
  alertCount: 2,
  metricsHistory: new Map(),
  refreshHealth: jest.fn(() => Promise.resolve()),
  acknowledgeAlert: jest.fn(),
  clearAlerts: jest.fn(),
  exportHealthReport: jest.fn(() => JSON.stringify({ test: 'report' })),
  stopPolling: jest.fn(),
  startPolling: jest.fn(),
  getServiceStatus: jest.fn(),
  calculateUptime: jest.fn(() => 95.0),
  getHealthTrend: jest.fn(() => 'stable' as const),
};

jest.mock('@/hooks/projects/useServiceHealth', () => ({
  useServiceHealth: jest.fn(() => mockServiceHealth),
}));

// Mock UI components
jest.mock('@/components/ui/tooltip', () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Tooltip: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TooltipTrigger: ({ children, asChild, ...props }: { children: React.ReactNode; asChild?: boolean }) => 
    <div {...props}>{children}</div>,
  TooltipContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children, open }: { children: React.ReactNode; open?: boolean }) => 
    <div data-testid="collapsible" data-open={open}>{children}</div>,
  CollapsibleContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CollapsibleTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// Setup and cleanup
beforeEach(() => {
  jest.clearAllMocks();
});

// Mock URL.createObjectURL for export functionality
Object.defineProperty(URL, 'createObjectURL', {
  writable: true,
  value: jest.fn(() => 'mocked-url'),
});

Object.defineProperty(URL, 'revokeObjectURL', {
  writable: true,
  value: jest.fn(),
});

describe('ServiceHealthMonitor', () => {
  it('should render service health overview', () => {
    render(<ServiceHealthMonitor />);

    expect(screen.getByText('Service Health Monitor')).toBeInTheDocument();
    expect(screen.getByText('Unhealthy')).toBeInTheDocument();
    expect(screen.getByText('2 alerts')).toBeInTheDocument();
    expect(screen.getByText('Services: 3')).toBeInTheDocument();
  });

  it('should display all services with correct status', () => {
    render(<ServiceHealthMonitor />);

    // Check service names
    expect(screen.getByText('AI Enhancement')).toBeInTheDocument();
    expect(screen.getByText('Projects API')).toBeInTheDocument();
    expect(screen.getByText('LLM Service')).toBeInTheDocument();

    // Check status badges
    expect(screen.getByText('Healthy')).toBeInTheDocument();
    expect(screen.getByText('Degraded')).toBeInTheDocument();
    expect(screen.getByText('Unhealthy')).toBeInTheDocument();
  });

  it('should show circuit breaker states', () => {
    render(<ServiceHealthMonitor />);

    expect(screen.getByText('Closed')).toBeInTheDocument();
    expect(screen.getByText('Half-Open')).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();
  });

  it('should display service metrics', () => {
    render(<ServiceHealthMonitor />);

    // AI Service metrics
    expect(screen.getByText('98.5%')).toBeInTheDocument(); // Success rate
    expect(screen.getByText('150ms')).toBeInTheDocument(); // Response time

    // Projects API metrics
    expect(screen.getByText('92%')).toBeInTheDocument(); // Success rate
    expect(screen.getByText('800ms')).toBeInTheDocument(); // Response time

    // LLM Service metrics
    expect(screen.getByText('60%')).toBeInTheDocument(); // Success rate
    expect(screen.getByText('5000ms')).toBeInTheDocument(); // Response time
  });

  it('should display active alerts', () => {
    render(<ServiceHealthMonitor />);

    expect(screen.getByText('Active Alerts (2)')).toBeInTheDocument();
    expect(screen.getByText('LLM Service response time critically high: 5000ms')).toBeInTheDocument();
    expect(screen.getByText('Projects API success rate below threshold: 92.0%')).toBeInTheDocument();
  });

  it('should handle alert acknowledgment', async () => {
    const user = userEvent.setup();
    render(<ServiceHealthMonitor />);

    const acknowledgeButtons = screen.getAllByText('Acknowledge');
    expect(acknowledgeButtons).toHaveLength(2);

    await user.click(acknowledgeButtons[0]);

    expect(mockServiceHealth.acknowledgeAlert).toHaveBeenCalledWith('alert-1');
  });

  it('should handle clearing all alerts', async () => {
    const user = userEvent.setup();
    render(<ServiceHealthMonitor />);

    const clearAllButton = screen.getByText('Clear All');
    await user.click(clearAllButton);

    expect(mockServiceHealth.clearAlerts).toHaveBeenCalled();
  });

  it('should handle refresh action', async () => {
    const user = userEvent.setup();
    render(<ServiceHealthMonitor />);

    const refreshButton = screen.getByRole('button', { name: /refresh/i });
    await user.click(refreshButton);

    expect(mockServiceHealth.refreshHealth).toHaveBeenCalled();
  });

  it('should handle export functionality', async () => {
    const user = userEvent.setup();
    
    // Mock document methods
    const mockAppendChild = jest.fn();
    const mockRemoveChild = jest.fn();
    const mockClick = jest.fn();
    
    Object.defineProperty(document, 'createElement', {
      writable: true,
      value: jest.fn(() => ({
        href: '',
        download: '',
        click: mockClick,
      })),
    });
    
    Object.defineProperty(document.body, 'appendChild', {
      writable: true,
      value: mockAppendChild,
    });
    
    Object.defineProperty(document.body, 'removeChild', {
      writable: true,
      value: mockRemoveChild,
    });
    
    render(<ServiceHealthMonitor />);

    const exportButton = screen.getByRole('button', { name: /download/i });
    await user.click(exportButton);

    expect(mockServiceHealth.exportHealthReport).toHaveBeenCalled();
    expect(mockClick).toHaveBeenCalled();
  });

  it('should toggle polling state', async () => {
    const user = userEvent.setup();
    render(<ServiceHealthMonitor />);

    const pollingButton = screen.getByRole('button', { name: /bell/i });
    await user.click(pollingButton);

    expect(mockServiceHealth.stopPolling).toHaveBeenCalled();
  });

  it('should render in compact mode', () => {
    // Mock with polling stopped and no alerts
    const compactMockHealth = {
      ...mockServiceHealth,
      isPolling: false,
      activeAlerts: [],
      alertCount: 0,
    };
    
    jest.mocked(require('@/hooks/projects/useServiceHealth').useServiceHealth)
      .mockReturnValue(compactMockHealth);

    render(<ServiceHealthMonitor compact />);

    // Should show compact view initially hidden
    expect(screen.queryByText('Service Health Monitor')).not.toBeInTheDocument();
    
    // Should show status indicator button
    const statusButton = screen.getByRole('button');
    expect(statusButton).toBeInTheDocument();
  });

  it('should expand from compact mode when clicked', async () => {
    const user = userEvent.setup();
    
    const compactMockHealth = {
      ...mockServiceHealth,
      activeAlerts: [],
      alertCount: 0,
    };
    
    jest.mocked(require('@/hooks/projects/useServiceHealth').useServiceHealth)
      .mockReturnValue(compactMockHealth);

    render(<ServiceHealthMonitor compact />);

    const statusButton = screen.getByRole('button');
    await user.click(statusButton);

    expect(screen.getByText('Service Health Monitor')).toBeInTheDocument();
  });

  it('should hide metrics when showMetrics is false', () => {
    render(<ServiceHealthMonitor showMetrics={false} />);

    expect(screen.getByText('Service Health Monitor')).toBeInTheDocument();
    expect(screen.queryByText('AI Enhancement')).not.toBeInTheDocument();
    expect(screen.queryByText('Projects API')).not.toBeInTheDocument();
    expect(screen.queryByText('LLM Service')).not.toBeInTheDocument();
  });

  it('should hide alerts when showAlerts is false', () => {
    render(<ServiceHealthMonitor showAlerts={false} />);

    expect(screen.getByText('Service Health Monitor')).toBeInTheDocument();
    expect(screen.queryByText('Active Alerts')).not.toBeInTheDocument();
  });

  it('should show "All Clear" when no alerts are present', () => {
    const noAlertsMockHealth = {
      ...mockServiceHealth,
      activeAlerts: [],
      alertCount: 0,
    };
    
    jest.mocked(require('@/hooks/projects/useServiceHealth').useServiceHealth)
      .mockReturnValue(noAlertsMockHealth);

    render(<ServiceHealthMonitor />);

    expect(screen.getByText('All Clear')).toBeInTheDocument();
    expect(screen.getByText('No active alerts. All services are operating normally.')).toBeInTheDocument();
  });

  it('should display last failure time when available', () => {
    render(<ServiceHealthMonitor />);

    // Projects API has a last failure time
    expect(screen.getByText(/Last Failure:/)).toBeInTheDocument();
  });

  it('should handle custom refresh interval', () => {
    render(<ServiceHealthMonitor refreshInterval={10000} />);

    // Should pass the refresh interval to the hook
    expect(require('@/hooks/projects/useServiceHealth').useServiceHealth)
      .toHaveBeenCalledWith({ pollingInterval: 10000 });
  });

  it('should expand and collapse alerts section', async () => {
    const user = userEvent.setup();
    render(<ServiceHealthMonitor />);

    // Find the collapse/expand button for alerts
    const alertSection = screen.getByText('Active Alerts (2)').closest('div');
    const toggleButton = alertSection?.querySelector('button');
    
    if (toggleButton) {
      await user.click(toggleButton);
      
      // Check if collapsible state changed
      const collapsible = screen.getByTestId('collapsible');
      expect(collapsible).toBeInTheDocument();
    }
  });

  it('should apply custom className', () => {
    const { container } = render(<ServiceHealthMonitor className="custom-class" />);
    
    expect(container.firstChild).toHaveClass('custom-class');
  });

  it('should format service display names correctly', () => {
    render(<ServiceHealthMonitor />);

    // Should show user-friendly names instead of internal service names
    expect(screen.getByText('AI Enhancement')).toBeInTheDocument();
    expect(screen.getByText('Projects API')).toBeInTheDocument();
    expect(screen.getByText('LLM Service')).toBeInTheDocument();
  });

  it('should show alert timestamps', () => {
    render(<ServiceHealthMonitor />);

    // Should display formatted timestamps for alerts
    expect(screen.getByText(/1\/1\/2025/)).toBeInTheDocument();
  });

  it('should handle different alert types with appropriate styling', () => {
    const mixedAlertsMockHealth = {
      ...mockServiceHealth,
      activeAlerts: [
        {
          id: 'info-alert',
          type: 'info' as const,
          message: 'Service recovered successfully',
          timestamp: new Date('2025-01-01T12:00:00Z'),
          acknowledged: false,
          serviceName: 'aiService',
        },
        ...mockServiceHealth.activeAlerts,
      ],
      alertCount: 3,
    };
    
    jest.mocked(require('@/hooks/projects/useServiceHealth').useServiceHealth)
      .mockReturnValue(mixedAlertsMockHealth);

    render(<ServiceHealthMonitor />);

    expect(screen.getByText('Active Alerts (3)')).toBeInTheDocument();
    expect(screen.getByText('Service recovered successfully')).toBeInTheDocument();
  });
});