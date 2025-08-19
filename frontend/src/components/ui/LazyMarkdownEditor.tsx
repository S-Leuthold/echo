"use client";

import dynamic from 'next/dynamic';
import { ComponentProps } from 'react';

// Lazy load the heavy markdown editor component
const NovelMarkdownEditor = dynamic(
  () => import('./novel-markdown-editor').then(mod => ({ default: mod.NovelMarkdownEditor })),
  {
    ssr: false,
    loading: () => (
      <div className="relative w-full">
        <div className="border border-border rounded-lg p-4">
          <div className="animate-pulse">
            <div className="h-4 bg-muted rounded w-3/4 mb-3"></div>
            <div className="h-4 bg-muted rounded w-1/2 mb-3"></div>
            <div className="h-4 bg-muted rounded w-2/3 mb-3"></div>
            <div className="h-32 bg-muted rounded"></div>
          </div>
        </div>
        <div className="flex justify-center mt-3">
          <div className="h-6 w-20 bg-muted rounded animate-pulse"></div>
        </div>
      </div>
    )
  }
);

// Re-export with proper TypeScript support
interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}

export function LazyMarkdownEditor(props: MarkdownEditorProps) {
  return <NovelMarkdownEditor {...props} />;
}