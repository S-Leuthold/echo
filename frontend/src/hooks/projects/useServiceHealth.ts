/**
 * useServiceHealth Hook - Real-time Service Health Monitoring
 * 
 * Provides comprehensive monitoring of circuit breaker status,
 * service availability, performance metrics, and health alerts.
 * 
 * Part of Phase 3A improvement plan for service health monitoring.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { circuitBreakers, getCircuitBreakerHealth, CircuitState } from '@/utils/circuitBreaker';

export interface ServiceMetrics {
  avgResponseTime: number;
  successRate: number;
  totalRequests: number;
  recentFailures: number;
  lastFailureTime?: Date;
  uptime: number; // percentage
}

export interface ServiceHealthStatus {
  serviceName: string;
  status: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
  circuitState: CircuitState;
  metrics: ServiceMetrics;
  lastChecked: Date;
  alerts: ServiceAlert[];
}

export interface ServiceAlert {
  id: string;
  type: 'warning' | 'error' | 'info';
  message: string;
  timestamp: Date;
  acknowledged: boolean;
  serviceName: string;
}

export interface HealthCheckConfig {
  pollingInterval: number; // milliseconds
  alertThresholds: {
    successRateWarning: number; // percentage
    successRateError: number; // percentage
    responseTimeWarning: number; // milliseconds
    responseTimeError: number; // milliseconds
  };
  retentionPeriod: number; // milliseconds to keep historical data
}

export interface UseServiceHealthReturn {
  // Current status
  services: Map<string, ServiceHealthStatus>;
  overallHealth: 'healthy' | 'degraded' | 'unhealthy';
  isPolling: boolean;
  
  // Historical data
  metricsHistory: Map<string, ServiceMetrics[]>;
  
  // Alerts
  activeAlerts: ServiceAlert[];
  alertCount: number;
  
  // Actions
  startPolling: () => void;
  stopPolling: () => void;
  refreshHealth: () => Promise<void>;
  acknowledgeAlert: (alertId: string) => void;
  clearAlerts: (serviceName?: string) => void;
  getServiceStatus: (serviceName: string) => ServiceHealthStatus | undefined;
  
  // Utilities
  calculateUptime: (serviceName: string, periodHours?: number) => number;
  getHealthTrend: (serviceName: string) => 'improving' | 'stable' | 'degrading';
  exportHealthReport: () => string;
}

const DEFAULT_CONFIG: HealthCheckConfig = {
  pollingInterval: 5000, // 5 seconds
  alertThresholds: {
    successRateWarning: 95, // Alert if below 95%
    successRateError: 90,   // Critical if below 90%
    responseTimeWarning: 2000, // 2 seconds
    responseTimeError: 5000,   // 5 seconds
  },
  retentionPeriod: 24 * 60 * 60 * 1000, // 24 hours
};

// Service name mapping for better display
const SERVICE_DISPLAY_NAMES: Record<string, string> = {
  aiService: 'AI Enhancement Service',
  projectsApi: 'Projects API',
  llmService: 'LLM Service',
};

export function useServiceHealth(config: Partial<HealthCheckConfig> = {}): UseServiceHealthReturn {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };
  
  const [services, setServices] = useState<Map<string, ServiceHealthStatus>>(new Map());
  const [metricsHistory, setMetricsHistory] = useState<Map<string, ServiceMetrics[]>>(new Map());
  const [activeAlerts, setActiveAlerts] = useState<ServiceAlert[]>([]);
  const [isPolling, setIsPolling] = useState(false);
  
  const pollingIntervalRef = useRef<NodeJS.Timeout>();
  const metricsTrackingRef = useRef<Map<string, Array<{ timestamp: Date; responseTime: number; success: boolean }>>>(new Map());
  
  // Calculate service status based on circuit breaker state and metrics
  const calculateServiceStatus = useCallback((
    circuitState: CircuitState, 
    metrics: ServiceMetrics
  ): ServiceHealthStatus['status'] => {
    if (circuitState === CircuitState.OPEN) {
      return 'unhealthy';
    }
    
    if (circuitState === CircuitState.HALF_OPEN) {
      return 'degraded';
    }
    
    // Check metrics thresholds
    const { successRate, avgResponseTime } = metrics;
    
    if (successRate < finalConfig.alertThresholds.successRateError || 
        avgResponseTime > finalConfig.alertThresholds.responseTimeError) {
      return 'unhealthy';
    }
    
    if (successRate < finalConfig.alertThresholds.successRateWarning || 
        avgResponseTime > finalConfig.alertThresholds.responseTimeWarning) {
      return 'degraded';
    }
    
    return 'healthy';
  }, [finalConfig.alertThresholds]);

  // Generate alerts based on service status changes
  const generateAlerts = useCallback((
    serviceName: string, 
    currentStatus: ServiceHealthStatus,
    previousStatus?: ServiceHealthStatus
  ): ServiceAlert[] => {
    const alerts: ServiceAlert[] = [];
    
    // Status change alerts
    if (previousStatus && previousStatus.status !== currentStatus.status) {
      const alertType = currentStatus.status === 'unhealthy' ? 'error' : 
                       currentStatus.status === 'degraded' ? 'warning' : 'info';
      
      alerts.push({
        id: `status-${serviceName}-${Date.now()}`,
        type: alertType,
        message: `${SERVICE_DISPLAY_NAMES[serviceName] || serviceName} status changed from ${previousStatus.status} to ${currentStatus.status}`,
        timestamp: new Date(),
        acknowledged: false,
        serviceName,
      });
    }
    
    // Circuit breaker state change alerts
    if (previousStatus && previousStatus.circuitState !== currentStatus.circuitState) {
      const alertType = currentStatus.circuitState === CircuitState.OPEN ? 'error' : 'info';
      
      alerts.push({
        id: `circuit-${serviceName}-${Date.now()}`,
        type: alertType,
        message: `${SERVICE_DISPLAY_NAMES[serviceName] || serviceName} circuit breaker changed to ${currentStatus.circuitState}`,
        timestamp: new Date(),
        acknowledged: false,
        serviceName,
      });
    }
    
    // Metrics threshold alerts
    const { metrics } = currentStatus;
    const { alertThresholds } = finalConfig;
    
    if (metrics.successRate < alertThresholds.successRateError) {
      alerts.push({
        id: `success-rate-${serviceName}-${Date.now()}`,
        type: 'error',
        message: `${SERVICE_DISPLAY_NAMES[serviceName] || serviceName} success rate critically low: ${metrics.successRate.toFixed(1)}%`,
        timestamp: new Date(),
        acknowledged: false,
        serviceName,
      });
    } else if (metrics.successRate < alertThresholds.successRateWarning) {
      alerts.push({
        id: `success-rate-warn-${serviceName}-${Date.now()}`,
        type: 'warning',
        message: `${SERVICE_DISPLAY_NAMES[serviceName] || serviceName} success rate below threshold: ${metrics.successRate.toFixed(1)}%`,
        timestamp: new Date(),
        acknowledged: false,
        serviceName,
      });
    }
    
    if (metrics.avgResponseTime > alertThresholds.responseTimeError) {
      alerts.push({
        id: `response-time-${serviceName}-${Date.now()}`,
        type: 'error',
        message: `${SERVICE_DISPLAY_NAMES[serviceName] || serviceName} response time critically high: ${metrics.avgResponseTime}ms`,
        timestamp: new Date(),
        acknowledged: false,
        serviceName,
      });
    } else if (metrics.avgResponseTime > alertThresholds.responseTimeWarning) {
      alerts.push({
        id: `response-time-warn-${serviceName}-${Date.now()}`,
        type: 'warning',
        message: `${SERVICE_DISPLAY_NAMES[serviceName] || serviceName} response time elevated: ${metrics.avgResponseTime}ms`,
        timestamp: new Date(),
        acknowledged: false,
        serviceName,
      });
    }
    
    return alerts;
  }, [finalConfig.alertThresholds]);

  // Calculate metrics from tracking data
  const calculateMetrics = useCallback((serviceName: string): ServiceMetrics => {
    const trackingData = metricsTrackingRef.current.get(serviceName) || [];
    const recentData = trackingData.filter(
      entry => Date.now() - entry.timestamp.getTime() < 60000 // Last minute
    );
    
    if (recentData.length === 0) {
      return {
        avgResponseTime: 0,
        successRate: 100,
        totalRequests: 0,
        recentFailures: 0,
        uptime: 100,
      };
    }
    
    const totalRequests = recentData.length;
    const successfulRequests = recentData.filter(entry => entry.success).length;
    const failedRequests = totalRequests - successfulRequests;
    const avgResponseTime = recentData.reduce((sum, entry) => sum + entry.responseTime, 0) / totalRequests;
    const successRate = (successfulRequests / totalRequests) * 100;
    
    const lastFailure = recentData
      .filter(entry => !entry.success)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())[0];
    
    return {
      avgResponseTime: Math.round(avgResponseTime),
      successRate: Math.round(successRate * 100) / 100,
      totalRequests,
      recentFailures: failedRequests,
      lastFailureTime: lastFailure?.timestamp,
      uptime: successRate,
    };
  }, []);

  // Refresh health status for all services
  const refreshHealth = useCallback(async (): Promise<void> => {
    try {
      const circuitBreakerHealth = getCircuitBreakerHealth();
      const currentTime = new Date();
      
      setServices(prev => {
        const newServices = new Map(prev);
        
        Object.entries(circuitBreakerHealth).forEach(([serviceName, cbStatus]) => {
          const metrics = calculateMetrics(serviceName);
          const previousStatus = prev.get(serviceName);
          
          const status: ServiceHealthStatus = {
            serviceName,
            status: calculateServiceStatus(cbStatus.state, metrics),
            circuitState: cbStatus.state,
            metrics,
            lastChecked: currentTime,
            alerts: [], // Will be set below
          };
          
          // Generate alerts for this service
          const newAlerts = generateAlerts(serviceName, status, previousStatus);
          status.alerts = newAlerts;
          
          newServices.set(serviceName, status);
          
          // Add new alerts to active alerts
          if (newAlerts.length > 0) {
            setActiveAlerts(prevAlerts => [...prevAlerts, ...newAlerts]);
          }
        });
        
        return newServices;
      });
      
      // Update metrics history
      setMetricsHistory(prev => {
        const newHistory = new Map(prev);
        
        Object.keys(circuitBreakerHealth).forEach(serviceName => {
          const metrics = calculateMetrics(serviceName);
          const serviceHistory = prev.get(serviceName) || [];
          
          // Add current metrics to history
          const updatedHistory = [...serviceHistory, metrics];
          
          // Keep only recent history (within retention period)
          const cutoffTime = Date.now() - finalConfig.retentionPeriod;
          const filteredHistory = updatedHistory.filter(
            (_, index) => index >= updatedHistory.length - 100 // Keep last 100 entries
          );
          
          newHistory.set(serviceName, filteredHistory);
        });
        
        return newHistory;
      });
      
    } catch (error) {
      console.error('Failed to refresh service health:', error);
    }
  }, [calculateMetrics, calculateServiceStatus, generateAlerts, finalConfig.retentionPeriod]);

  // Track individual service calls (to be called from circuit breakers)
  const trackServiceCall = useCallback((
    serviceName: string, 
    responseTime: number, 
    success: boolean
  ) => {
    const trackingData = metricsTrackingRef.current.get(serviceName) || [];
    const newEntry = {
      timestamp: new Date(),
      responseTime,
      success,
    };
    
    trackingData.push(newEntry);
    
    // Keep only recent entries (last hour)
    const cutoffTime = Date.now() - 60 * 60 * 1000; // 1 hour
    const filteredData = trackingData.filter(
      entry => entry.timestamp.getTime() > cutoffTime
    );
    
    metricsTrackingRef.current.set(serviceName, filteredData);
  }, []);

  // Polling control
  const startPolling = useCallback(() => {
    if (pollingIntervalRef.current) return;
    
    setIsPolling(true);
    refreshHealth(); // Initial check
    
    pollingIntervalRef.current = setInterval(() => {
      refreshHealth();
    }, finalConfig.pollingInterval);
  }, [refreshHealth, finalConfig.pollingInterval]);

  const stopPolling = useCallback(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = undefined;
    }
    setIsPolling(false);
  }, []);

  // Alert management
  const acknowledgeAlert = useCallback((alertId: string) => {
    setActiveAlerts(prev => 
      prev.map(alert => 
        alert.id === alertId 
          ? { ...alert, acknowledged: true }
          : alert
      )
    );
  }, []);

  const clearAlerts = useCallback((serviceName?: string) => {
    setActiveAlerts(prev => 
      serviceName 
        ? prev.filter(alert => alert.serviceName !== serviceName)
        : []
    );
  }, []);

  // Utility functions
  const getServiceStatus = useCallback((serviceName: string) => {
    return services.get(serviceName);
  }, [services]);

  const calculateUptime = useCallback((serviceName: string, periodHours: number = 24): number => {
    const trackingData = metricsTrackingRef.current.get(serviceName) || [];
    const cutoffTime = Date.now() - (periodHours * 60 * 60 * 1000);
    const relevantData = trackingData.filter(entry => entry.timestamp.getTime() > cutoffTime);
    
    if (relevantData.length === 0) return 100;
    
    const successfulRequests = relevantData.filter(entry => entry.success).length;
    return (successfulRequests / relevantData.length) * 100;
  }, []);

  const getHealthTrend = useCallback((serviceName: string): 'improving' | 'stable' | 'degrading' => {
    const history = metricsHistory.get(serviceName) || [];
    if (history.length < 2) return 'stable';
    
    const recent = history.slice(-5); // Last 5 data points
    const older = history.slice(-10, -5); // Previous 5 data points
    
    if (recent.length === 0 || older.length === 0) return 'stable';
    
    const recentAvgSuccess = recent.reduce((sum, m) => sum + m.successRate, 0) / recent.length;
    const olderAvgSuccess = older.reduce((sum, m) => sum + m.successRate, 0) / older.length;
    
    const difference = recentAvgSuccess - olderAvgSuccess;
    
    if (difference > 5) return 'improving';
    if (difference < -5) return 'degrading';
    return 'stable';
  }, [metricsHistory]);

  const exportHealthReport = useCallback((): string => {
    const report = {
      timestamp: new Date().toISOString(),
      services: Array.from(services.entries()).map(([name, status]) => ({
        name,
        displayName: SERVICE_DISPLAY_NAMES[name] || name,
        status: status.status,
        circuitState: status.circuitState,
        metrics: status.metrics,
        trend: getHealthTrend(name),
        uptime24h: calculateUptime(name, 24),
      })),
      overallHealth: Array.from(services.values()).reduce((overall, service) => {
        if (service.status === 'unhealthy') return 'unhealthy';
        if (service.status === 'degraded' && overall === 'healthy') return 'degraded';
        return overall;
      }, 'healthy' as UseServiceHealthReturn['overallHealth']),
      activeAlerts: activeAlerts.filter(alert => !alert.acknowledged),
      config: finalConfig,
    };
    
    return JSON.stringify(report, null, 2);
  }, [services, activeAlerts, finalConfig, getHealthTrend, calculateUptime]);

  // Calculate overall health
  const overallHealth = Array.from(services.values()).reduce((overall, service) => {
    if (service.status === 'unhealthy') return 'unhealthy';
    if (service.status === 'degraded' && overall === 'healthy') return 'degraded';
    return overall;
  }, 'healthy' as UseServiceHealthReturn['overallHealth']);

  // Auto-start polling on mount
  useEffect(() => {
    startPolling();
    return () => stopPolling();
  }, [startPolling, stopPolling]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  // Expose tracking function for circuit breakers to call
  useEffect(() => {
    // In a real implementation, we'd integrate this with the circuit breakers
    // For now, we'll simulate some tracking data
    if (typeof window !== 'undefined') {
      (window as any).__serviceHealthTracker = trackServiceCall;
    }
  }, [trackServiceCall]);

  return {
    // Current status
    services,
    overallHealth,
    isPolling,
    
    // Historical data
    metricsHistory,
    
    // Alerts
    activeAlerts: activeAlerts.filter(alert => !alert.acknowledged),
    alertCount: activeAlerts.filter(alert => !alert.acknowledged).length,
    
    // Actions
    startPolling,
    stopPolling,
    refreshHealth,
    acknowledgeAlert,
    clearAlerts,
    getServiceStatus,
    
    // Utilities
    calculateUptime,
    getHealthTrend,
    exportHealthReport,
  };
}