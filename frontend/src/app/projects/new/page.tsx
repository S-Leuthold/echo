/**
 * New Project Page
 * 
 * Redirects to main projects page with wizard open.
 * All project creation now happens via modal in the main projects view.
 */

"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function NewProjectPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to main projects page
    // The projects page will handle opening the creation wizard
    router.replace('/projects?create=true');
  }, [router]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center">
        <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-muted-foreground">Redirecting to project creation...</p>
      </div>
    </div>
  );
}