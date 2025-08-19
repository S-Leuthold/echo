/**
 * ServiceHealthMonitor - Real-time Service Health Display Component
 * 
 * Provides visual indicators for service health status, circuit breaker states,
 * performance metrics, and active alerts in a compact, user-friendly interface.
 * 
 * Part of Phase 3A improvement plan for service health monitoring.
 */

"use client";

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  Activity, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Zap,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Download,
  Eye,
  EyeOff,
  Bell,
  BellOff
} from 'lucide-react';
import { useServiceHealth, type ServiceHealthStatus, type ServiceAlert } from '@/hooks/projects/useServiceHealth';
import { CircuitState } from '@/utils/circuitBreaker';

interface ServiceHealthMonitorProps {
  compact?: boolean;
  showAlerts?: boolean;
  showMetrics?: boolean;
  refreshInterval?: number;
  className?: string;
}

const SERVICE_STATUS_CONFIG = {
  healthy: {
    icon: CheckCircle,
    color: 'text-green-600',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200',
    label: 'Healthy',
  },
  degraded: {
    icon: AlertTriangle,
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-50',
    borderColor: 'border-yellow-200',
    label: 'Degraded',
  },
  unhealthy: {
    icon: XCircle,
    color: 'text-red-600',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
    label: 'Unhealthy',
  },
  unknown: {
    icon: Clock,
    color: 'text-gray-600',
    bgColor: 'bg-gray-50',
    borderColor: 'border-gray-200',
    label: 'Unknown',
  },
} as const;

const CIRCUIT_STATE_CONFIG = {
  [CircuitState.CLOSED]: {
    label: 'Closed',
    color: 'text-green-600',
    description: 'Normal operation',
  },
  [CircuitState.OPEN]: {
    label: 'Open',
    color: 'text-red-600',
    description: 'Service unavailable',
  },
  [CircuitState.HALF_OPEN]: {
    label: 'Half-Open',
    color: 'text-yellow-600',
    description: 'Testing recovery',
  },
} as const;

function ServiceStatusIndicator({ 
  service, 
  compact = false 
}: { 
  service: ServiceHealthStatus; 
  compact?: boolean;
}) {
  const config = SERVICE_STATUS_CONFIG[service.status];
  const Icon = config.icon;
  const circuitConfig = CIRCUIT_STATE_CONFIG[service.circuitState];

  const formatDisplayName = (name: string) => {
    const displayNames: Record<string, string> = {
      aiService: 'AI Enhancement',
      projectsApi: 'Projects API',
      llmService: 'LLM Service',
    };
    return displayNames[name] || name;
  };

  if (compact) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className={`flex items-center gap-2 p-2 rounded-md ${config.bgColor} ${config.borderColor} border`}>
              <Icon className={`w-4 h-4 ${config.color}`} />
              <span className="text-sm font-medium">{formatDisplayName(service.serviceName)}</span>
            </div>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-sm">
            <div className="space-y-2">
              <div className="font-medium">{formatDisplayName(service.serviceName)}</div>
              <div className="text-sm space-y-1">
                <div>Status: <span className={config.color}>{config.label}</span></div>
                <div>Circuit: <span className={circuitConfig.color}>{circuitConfig.label}</span></div>
                <div>Success Rate: {service.metrics.successRate}%</div>
                <div>Avg Response: {service.metrics.avgResponseTime}ms</div>
                <div>Last Check: {service.lastChecked.toLocaleTimeString()}</div>
              </div>
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <Card className={`${config.borderColor} border-l-4`}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <Icon className={`w-4 h-4 ${config.color}`} />
            <span>{formatDisplayName(service.serviceName)}</span>
          </div>
          <Badge variant="outline" className={`${config.color} ${config.bgColor}`}>
            {config.label}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="font-medium text-gray-600">Circuit State</div>
            <div className={`${circuitConfig.color} font-medium`}>
              {circuitConfig.label}
            </div>
            <div className="text-xs text-gray-500">{circuitConfig.description}</div>
          </div>
          <div>
            <div className="font-medium text-gray-600">Success Rate</div>
            <div className="font-medium">{service.metrics.successRate}%</div>
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="font-medium text-gray-600">Avg Response</div>
            <div className="font-medium">{service.metrics.avgResponseTime}ms</div>
          </div>
          <div>
            <div className="font-medium text-gray-600">Recent Requests</div>
            <div className="font-medium">{service.metrics.totalRequests}</div>
          </div>
        </div>

        {service.metrics.lastFailureTime && (
          <div className="text-xs text-gray-500">
            Last Failure: {service.metrics.lastFailureTime.toLocaleString()}
          </div>
        )}
        
        <div className="text-xs text-gray-500">
          Last Check: {service.lastChecked.toLocaleString()}
        </div>
      </CardContent>
    </Card>
  );
}

function AlertsList({ 
  alerts, 
  onAcknowledge, 
  onClear 
}: { 
  alerts: ServiceAlert[];
  onAcknowledge: (alertId: string) => void;
  onClear: () => void;
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (alerts.length === 0) {
    return (
      <Alert className="border-green-200 bg-green-50/30">
        <CheckCircle className="h-4 w-4 text-green-600" />
        <AlertTitle className="text-green-900">All Clear</AlertTitle>
        <AlertDescription className="text-green-800">
          No active alerts. All services are operating normally.
        </AlertDescription>
      </Alert>
    );
  }

  const groupedAlerts = alerts.reduce((groups, alert) => {
    const key = alert.type;
    if (!groups[key]) groups[key] = [];
    groups[key].push(alert);
    return groups;
  }, {} as Record<string, ServiceAlert[]>);

  const alertTypeConfig = {
    error: { color: 'text-red-600', bgColor: 'bg-red-50', borderColor: 'border-red-200', icon: XCircle },
    warning: { color: 'text-yellow-600', bgColor: 'bg-yellow-50', borderColor: 'border-yellow-200', icon: AlertTriangle },
    info: { color: 'text-blue-600', bgColor: 'bg-blue-50', borderColor: 'border-blue-200', icon: CheckCircle },
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-medium flex items-center gap-2">
          <Bell className="w-4 h-4" />
          Active Alerts ({alerts.length})
        </h4>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="h-auto p-1"
          >
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onClear}
            className="h-auto px-2 py-1 text-xs"
          >
            Clear All
          </Button>
        </div>
      </div>

      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CollapsibleContent className="space-y-2">
          {Object.entries(groupedAlerts).map(([type, typeAlerts]) => {
            const config = alertTypeConfig[type as keyof typeof alertTypeConfig];
            const Icon = config.icon;

            return (
              <div key={type} className="space-y-2">
                {typeAlerts.map((alert) => (
                  <Alert 
                    key={alert.id} 
                    className={`${config.borderColor} ${config.bgColor} border-l-4`}
                  >
                    <Icon className={`h-4 w-4 ${config.color}`} />
                    <div className="flex-1">
                      <AlertTitle className={config.color}>
                        {alert.serviceName} - {alert.type.toUpperCase()}
                      </AlertTitle>
                      <AlertDescription className="mt-1">
                        {alert.message}
                      </AlertDescription>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-xs text-gray-500">
                          {alert.timestamp.toLocaleString()}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onAcknowledge(alert.id)}
                          className="h-auto px-2 py-1 text-xs"
                        >
                          Acknowledge
                        </Button>
                      </div>
                    </div>
                  </Alert>
                ))}
              </div>
            );
          })}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

export function ServiceHealthMonitor({
  compact = false,
  showAlerts = true,
  showMetrics = true,
  refreshInterval,
  className = '',
}: ServiceHealthMonitorProps) {
  const {
    services,
    overallHealth,
    isPolling,
    activeAlerts,
    alertCount,
    refreshHealth,
    acknowledgeAlert,
    clearAlerts,
    exportHealthReport,
    stopPolling,
    startPolling,
  } = useServiceHealth(refreshInterval ? { pollingInterval: refreshInterval } : {});

  const [isVisible, setIsVisible] = useState(!compact);

  const overallConfig = SERVICE_STATUS_CONFIG[overallHealth];
  const OverallIcon = overallConfig.icon;

  const handleExport = () => {
    const report = exportHealthReport();
    const blob = new Blob([report], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `service-health-report-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (compact && !isVisible) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsVisible(true)}
              className={`h-auto p-2 ${className}`}
            >
              <div className="flex items-center gap-2">
                <OverallIcon className={`w-4 h-4 ${overallConfig.color}`} />
                <Activity className="w-4 h-4" />
                {alertCount > 0 && (
                  <Badge variant="destructive" className="h-4 px-1 text-xs">
                    {alertCount}
                  </Badge>
                )}
              </div>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <div className="space-y-1">
              <div>Overall Health: <span className={overallConfig.color}>{overallConfig.label}</span></div>
              <div>Services: {services.size}</div>
              <div>Active Alerts: {alertCount}</div>
              <div>Polling: {isPolling ? 'Active' : 'Stopped'}</div>
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5" />
              <span>Service Health Monitor</span>
              <div className="flex items-center gap-2">
                <OverallIcon className={`w-4 h-4 ${overallConfig.color}`} />
                <Badge variant="outline" className={`${overallConfig.color} ${overallConfig.bgColor}`}>
                  {overallConfig.label}
                </Badge>
                {alertCount > 0 && (
                  <Badge variant="destructive">
                    {alertCount} alert{alertCount !== 1 ? 's' : ''}
                  </Badge>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              {compact && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsVisible(false)}
                  className="h-auto p-2"
                >
                  {isVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              )}
              
              <Button
                variant="ghost"
                size="sm"
                onClick={isPolling ? stopPolling : startPolling}
                className="h-auto p-2"
              >
                {isPolling ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
              </Button>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={refreshHealth}
                className="h-auto p-2"
                disabled={!isPolling}
              >
                <RefreshCw className={`w-4 h-4 ${!isPolling ? 'opacity-50' : ''}`} />
              </Button>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={handleExport}
                className="h-auto p-2"
              >
                <Download className="w-4 h-4" />
              </Button>
            </div>
          </CardTitle>
        </CardHeader>

        {(isVisible || !compact) && (
          <CardContent className="pt-0">
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <div className="flex items-center gap-1">
                <Zap className="w-4 h-4" />
                <span>Polling: {isPolling ? 'Active' : 'Stopped'}</span>
              </div>
              <div>Services: {services.size}</div>
              <div>Last Updated: {new Date().toLocaleTimeString()}</div>
            </div>
          </CardContent>
        )}
      </Card>

      {(isVisible || !compact) && (
        <>
          {/* Services Grid */}
          {showMetrics && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from(services.values()).map((service) => (
                <ServiceStatusIndicator
                  key={service.serviceName}
                  service={service}
                  compact={compact}
                />
              ))}
            </div>
          )}

          {/* Alerts */}
          {showAlerts && (
            <AlertsList
              alerts={activeAlerts}
              onAcknowledge={acknowledgeAlert}
              onClear={() => clearAlerts()}
            />
          )}
        </>
      )}
    </div>
  );
}

export default ServiceHealthMonitor;