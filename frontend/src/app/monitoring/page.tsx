/**
 * Monitoring Dashboard Page
 * 
 * Comprehensive monitoring interface for AI services, performance metrics,
 * and system health. Built with lazy loading for optimal performance.
 * 
 * Part of Phase 3B: Monitoring Dashboard
 */

import { Suspense } from 'react';
import { Metadata } from 'next';
import { lazy } from 'react';

// Lazy load the heavy dashboard components
const LazyMonitoringDashboard = lazy(() => 
  import('@/components/projects/monitoring/MonitoringDashboard').then(m => ({
    default: m.MonitoringDashboard
  }))
);

const MonitoringDashboardSkeleton = lazy(() =>
  import('@/components/projects/monitoring/MonitoringDashboardSkeleton').then(m => ({
    default: m.MonitoringDashboardSkeleton
  }))
);

export const metadata: Metadata = {
  title: 'System Monitoring - Echo',
  description: 'Real-time monitoring of AI services, performance metrics, and system health',
};

export default function MonitoringPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Page Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">System Monitoring</h1>
              <p className="text-muted-foreground mt-1">
                Real-time monitoring of AI services, performance, and system health
              </p>
            </div>
            
            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <span>Live Data</span>
            </div>
          </div>
        </div>
      </div>

      {/* Dashboard Content */}
      <div className="container mx-auto px-4 py-6">
        <Suspense 
          fallback={
            <Suspense fallback={<div className="animate-pulse bg-muted h-96 rounded-lg"></div>}>
              <MonitoringDashboardSkeleton />
            </Suspense>
          }
        >
          <LazyMonitoringDashboard />
        </Suspense>
      </div>
    </div>
  );
}