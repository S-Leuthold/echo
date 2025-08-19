/**
 * SaveIndicator Component
 * 
 * A visual indicator for save states with animations and icons.
 * Shows saving, saved, and error states with appropriate colors and icons.
 */

"use client";

import React from 'react';
import { Check, X, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface SaveIndicatorProps {
  status: SaveStatus;
  className?: string;
  showText?: boolean;
  savedText?: string;
  savingText?: string;
  errorText?: string;
}

export const SaveIndicator: React.FC<SaveIndicatorProps> = ({
  status,
  className,
  showText = true,
  savedText = 'Saved',
  savingText = 'Saving...',
  errorText = 'Error saving'
}) => {
  if (status === 'idle') return null;

  const config = {
    saving: {
      icon: Loader2,
      text: savingText,
      className: 'text-muted-foreground',
      iconClassName: 'animate-spin'
    },
    saved: {
      icon: Check,
      text: savedText,
      className: 'text-green-600 dark:text-green-400',
      iconClassName: 'animate-in zoom-in-50 duration-300'
    },
    error: {
      icon: X,
      text: errorText,
      className: 'text-red-600 dark:text-red-400',
      iconClassName: 'animate-in shake duration-300'
    }
  };

  const currentConfig = config[status];
  const Icon = currentConfig.icon;

  return (
    <div className={cn(
      'flex items-center gap-1.5 text-xs transition-all duration-200',
      currentConfig.className,
      className
    )}>
      <Icon className={cn(
        'w-3 h-3 flex-shrink-0',
        currentConfig.iconClassName
      )} />
      {showText && (
        <span className="animate-in fade-in-0 slide-in-from-left-2 duration-200">
          {currentConfig.text}
        </span>
      )}
    </div>
  );
};