"use client";

import { useEffect } from 'react';
import { initPerformanceMonitoring } from '@/utils/performance';

/**
 * Performance monitoring component
 * Initializes performance tracking on the client side
 */
export function PerformanceMonitor() {
  useEffect(() => {
    initPerformanceMonitoring();
  }, []);

  return null; // This component doesn't render anything
}