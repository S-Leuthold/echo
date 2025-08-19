"use client";

import dynamic from 'next/dynamic';

// Lazy load DevPanel only in development
const DevPanel = dynamic(() => import("@/components/dev/DevPanel").then(mod => ({ default: mod.DevPanel })), {
  ssr: false,
  loading: () => null
});

export { DevPanel };