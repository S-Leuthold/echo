/**
 * SettingsItem Component
 * 
 * A reusable component for individual settings fields with consistent
 * layout, labels, descriptions, and spacing.
 */

"use client";

import React from 'react';
import { cn } from '@/lib/utils';

interface SettingsItemProps {
  label: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  required?: boolean;
  error?: string;
  layout?: 'horizontal' | 'vertical';
}

export const SettingsItem: React.FC<SettingsItemProps> = ({
  label,
  description,
  children,
  className,
  required = false,
  error,
  layout = 'vertical'
}) => {
  const isHorizontal = layout === 'horizontal';

  return (
    <div className={cn(
      'group',
      isHorizontal ? 'flex items-start justify-between gap-6' : 'space-y-2',
      className
    )}>
      {/* Label Section */}
      <div className={cn(
        isHorizontal ? 'flex-shrink-0 w-1/3' : 'w-full'
      )}>
        <label className="block text-sm font-medium text-foreground">
          {label}
          {required && (
            <span className="text-red-500 ml-1" aria-label="required">*</span>
          )}
        </label>
        {description && (
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            {description}
          </p>
        )}
      </div>

      {/* Input Section */}
      <div className={cn(
        isHorizontal ? 'flex-1 min-w-0' : 'w-full'
      )}>
        <div className="space-y-1">
          {children}
          {error && (
            <p className="text-xs text-red-600 flex items-center gap-1">
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/>
                <line x1="15" y1="9" x2="9" y2="15"/>
                <line x1="9" y1="9" x2="15" y2="15"/>
              </svg>
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};