/**
 * MonitoringDashboard - Comprehensive System Monitoring Interface
 * 
 * Provides real-time monitoring of AI services, performance metrics,
 * and system health in a clean, responsive layout.
 * 
 * Part of Phase 3B: Monitoring Dashboard
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Activity, AlertTriangle, CheckCircle, Clock, 
  RefreshCw, Settings, TrendingUp, TrendingDown,
  Zap, Server, Brain, Database, Globe, X
} from 'lucide-react';
import { useServiceHealth } from '@/hooks/projects/useServiceHealth';
import { ServiceHealthMonitor } from './ServiceHealthMonitor';
import { formatDistanceToNow } from 'date-fns';

interface MetricCard {
  title: string;
  value: string | number;
  change?: number;
  trend?: 'up' | 'down' | 'stable';
  icon: React.ComponentType<any>;
  color: string;
}

interface AlertItem {
  id: string;
  type: 'error' | 'warning' | 'info';
  title: string;
  message: string;
  timestamp: Date;
  service?: string;
}

export const MonitoringDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  
  const { healthState, refreshHealth } = useServiceHealth();

  // Mock data - in real implementation, this would come from APIs
  const [alerts, setAlerts] = useState<AlertItem[]>([
    {
      id: '1',
      type: 'warning',
      title: 'High AI Response Time',
      message: 'AI enhancement taking longer than usual (>5s average)',
      timestamp: new Date(Date.now() - 5 * 60 * 1000),
      service: 'ai-service'
    },
    {
      id: '2',
      type: 'info',
      title: 'Circuit Breaker Recovery',
      message: 'AI service circuit breaker has recovered',
      timestamp: new Date(Date.now() - 10 * 60 * 1000),
      service: 'ai-service'
    }
  ]);

  const metrics = useMemo((): MetricCard[] => [
    {
      title: 'System Health',
      value: '98.5%',
      change: 0.2,
      trend: 'up',
      icon: Activity,
      color: 'text-green-600'
    },
    {
      title: 'AI Response Time',
      value: '2.3s',
      change: -0.5,
      trend: 'down',
      icon: Brain,
      color: 'text-blue-600'
    },
    {
      title: 'Active Sessions',
      value: 12,
      change: 3,
      trend: 'up',
      icon: Globe,
      color: 'text-purple-600'
    },
    {
      title: 'Error Rate',
      value: '0.1%',
      change: -0.05,
      trend: 'down',
      icon: AlertTriangle,
      color: 'text-orange-600'
    }
  ], []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshHealth();
      setLastRefresh(new Date());
    } finally {
      setIsRefreshing(false);
    }
  };

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      refreshHealth();
      setLastRefresh(new Date());
    }, 30 * 1000);

    return () => clearInterval(interval);
  }, [refreshHealth]);

  const getAlertIcon = (type: AlertItem['type']) => {
    switch (type) {
      case 'error':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      default:
        return <CheckCircle className="w-4 h-4 text-blue-500" />;
    }
  };

  const getAlertColor = (type: AlertItem['type']) => {
    switch (type) {
      case 'error':
        return 'border-red-200 bg-red-50';
      case 'warning':
        return 'border-yellow-200 bg-yellow-50';
      default:
        return 'border-blue-200 bg-blue-50';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with refresh controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <h2 className="text-xl font-semibold">Dashboard Overview</h2>
          <Badge variant="outline" className="text-xs">
            Live
          </Badge>
        </div>
        
        <div className="flex items-center space-x-3">
          <span className="text-xs text-muted-foreground">
            Last updated {formatDistanceToNow(lastRefresh, { addSuffix: true })}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="h-8"
          >
            <RefreshCw className={`w-3 h-3 mr-1 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((metric, index) => {
          const Icon = metric.icon;
          const TrendIcon = metric.trend === 'up' ? TrendingUp : 
                          metric.trend === 'down' ? TrendingDown : null;
          
          return (
            <Card key={index}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-muted-foreground">
                    {metric.title}
                  </span>
                  <Icon className={`w-4 h-4 ${metric.color}`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-bold">{metric.value}</span>
                  {metric.change !== undefined && TrendIcon && (
                    <div className="flex items-center space-x-1">
                      <TrendIcon className={`w-3 h-3 ${
                        metric.trend === 'up' ? 'text-green-500' : 'text-red-500'
                      }`} />
                      <span className={`text-xs ${
                        metric.trend === 'up' ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {Math.abs(metric.change)}{typeof metric.value === 'string' && metric.value.includes('%') ? 'pp' : ''}
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main Dashboard Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="alerts">Alerts</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6 mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Service Status */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Server className="w-5 h-5" />
                    <span>Service Status</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ServiceHealthMonitor 
                    compact={false}
                    showMetrics={true}
                    showAlerts={false}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Recent Alerts */}
            <div>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <AlertTriangle className="w-5 h-5" />
                      <span>Recent Alerts</span>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {alerts.length}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-64">
                    <div className="space-y-3">
                      {alerts.length === 0 ? (
                        <div className="text-center py-8">
                          <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
                          <p className="text-sm text-muted-foreground">No recent alerts</p>
                        </div>
                      ) : (
                        alerts.map((alert) => (
                          <div
                            key={alert.id}
                            className={`border rounded-lg p-3 ${getAlertColor(alert.type)}`}
                          >
                            <div className="flex items-start space-x-2">
                              {getAlertIcon(alert.type)}
                              <div className="flex-1 min-w-0">
                                <h4 className="text-sm font-medium">{alert.title}</h4>
                                <p className="text-xs text-muted-foreground mt-1">
                                  {alert.message}
                                </p>
                                <div className="flex items-center space-x-2 mt-2 text-xs text-muted-foreground">
                                  <Clock className="w-3 h-3" />
                                  <span>
                                    {formatDistanceToNow(alert.timestamp, { addSuffix: true })}
                                  </span>
                                  {alert.service && (
                                    <>
                                      <span>•</span>
                                      <span>{alert.service}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>AI Service Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Average Response Time</span>
                    <span className="font-medium">2.3s</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Success Rate</span>
                    <span className="font-medium text-green-600">99.2%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Circuit Breaker Status</span>
                    <Badge variant="secondary" className="bg-green-100 text-green-800">
                      Closed
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Requests (Last Hour)</span>
                    <span className="font-medium">247</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>System Resources</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Memory Usage</span>
                    <span className="font-medium">68%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">CPU Usage</span>
                    <span className="font-medium">42%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Active Connections</span>
                    <span className="font-medium">12</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Cache Hit Rate</span>
                    <span className="font-medium text-green-600">94.5%</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="services" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Service Health Details</CardTitle>
            </CardHeader>
            <CardContent>
              <ServiceHealthMonitor 
                compact={false}
                showMetrics={true}
                showAlerts={true}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance" className="mt-6">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Performance Metrics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64 flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <TrendingUp className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>Performance charts will be displayed here</p>
                    <p className="text-xs mt-1">Real-time metrics and historical trends</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="alerts" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Alert Management</span>
                <Button variant="outline" size="sm">
                  <Settings className="w-3 h-3 mr-1" />
                  Configure
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`border rounded-lg p-4 ${getAlertColor(alert.type)}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-3">
                        {getAlertIcon(alert.type)}
                        <div className="flex-1">
                          <h4 className="font-medium">{alert.title}</h4>
                          <p className="text-sm text-muted-foreground mt-1">
                            {alert.message}
                          </p>
                          <div className="flex items-center space-x-3 mt-2 text-xs text-muted-foreground">
                            <div className="flex items-center space-x-1">
                              <Clock className="w-3 h-3" />
                              <span>
                                {formatDistanceToNow(alert.timestamp, { addSuffix: true })}
                              </span>
                            </div>
                            {alert.service && (
                              <div className="flex items-center space-x-1">
                                <Server className="w-3 h-3" />
                                <span>{alert.service}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};