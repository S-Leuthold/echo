/**
 * MonitoringDashboardSkeleton - Loading State Component
 * 
 * Provides skeleton loading state for the monitoring dashboard
 * while heavy components are loading.
 * 
 * Part of Phase 3B: Monitoring Dashboard
 */

import React from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export const MonitoringDashboardSkeleton: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Stats Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className="h-4 bg-muted rounded w-20 animate-pulse"></div>
                <div className="h-4 w-4 bg-muted rounded animate-pulse"></div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-8 bg-muted rounded w-16 animate-pulse mb-2"></div>
              <div className="h-3 bg-muted rounded w-24 animate-pulse"></div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Service Status Grid - Takes 2 columns */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="h-5 bg-muted rounded w-32 animate-pulse"></div>
                <div className="h-4 bg-muted rounded w-20 animate-pulse"></div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="h-4 bg-muted rounded w-24 animate-pulse"></div>
                      <div className="h-2 w-2 bg-muted rounded-full animate-pulse"></div>
                    </div>
                    <div className="h-3 bg-muted rounded w-32 animate-pulse mb-1"></div>
                    <div className="h-3 bg-muted rounded w-20 animate-pulse"></div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Alerts Panel - Takes 1 column */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="h-5 bg-muted rounded w-20 animate-pulse"></div>
                <div className="h-4 bg-muted rounded w-12 animate-pulse"></div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="border rounded p-3">
                    <div className="flex items-start space-x-2">
                      <div className="h-4 w-4 bg-muted rounded animate-pulse"></div>
                      <div className="flex-1">
                        <div className="h-3 bg-muted rounded w-full animate-pulse mb-1"></div>
                        <div className="h-3 bg-muted rounded w-2/3 animate-pulse"></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[...Array(2)].map((_, i) => (
          <Card key={i}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="h-5 bg-muted rounded w-40 animate-pulse"></div>
                <div className="h-4 bg-muted rounded w-16 animate-pulse"></div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-64 bg-muted rounded animate-pulse"></div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Performance Metrics */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="h-5 bg-muted rounded w-48 animate-pulse"></div>
            <div className="flex space-x-2">
              <div className="h-4 bg-muted rounded w-16 animate-pulse"></div>
              <div className="h-4 bg-muted rounded w-16 animate-pulse"></div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-48 bg-muted rounded animate-pulse"></div>
        </CardContent>
      </Card>
    </div>
  );
};