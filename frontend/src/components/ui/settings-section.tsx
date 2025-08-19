/**
 * SettingsSection Component
 * 
 * A reusable component for organizing settings into visually distinct sections
 * with consistent spacing, typography, and visual hierarchy.
 */

"use client";

import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SettingsSectionProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'warning' | 'danger';
  collapsible?: boolean;
  defaultExpanded?: boolean;
}

export const SettingsSection: React.FC<SettingsSectionProps> = ({
  title,
  description,
  icon: Icon,
  children,
  className,
  variant = 'default',
  collapsible = false,
  defaultExpanded = true
}) => {
  const [isExpanded, setIsExpanded] = React.useState(defaultExpanded);

  const sectionVariants = {
    default: 'bg-background border-border',
    warning: 'bg-yellow-50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-800',
    danger: 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800'
  };

  const iconVariants = {
    default: 'text-muted-foreground',
    warning: 'text-yellow-600 dark:text-yellow-400',
    danger: 'text-red-600 dark:text-red-400'
  };

  const titleVariants = {
    default: 'text-foreground',
    warning: 'text-yellow-900 dark:text-yellow-100',
    danger: 'text-red-900 dark:text-red-100'
  };

  const descriptionVariants = {
    default: 'text-muted-foreground',
    warning: 'text-yellow-700 dark:text-yellow-300',
    danger: 'text-red-700 dark:text-red-300'
  };

  return (
    <div className={cn(
      'rounded-lg border transition-all duration-200',
      sectionVariants[variant],
      className
    )}>
      {/* Header */}
      <div 
        className={cn(
          'flex items-center gap-3 p-4 pb-3',
          collapsible && 'cursor-pointer hover:bg-muted/30 rounded-t-lg transition-colors'
        )}
        onClick={collapsible ? () => setIsExpanded(!isExpanded) : undefined}
      >
        {Icon && (
          <div className={cn(
            'flex-shrink-0 w-5 h-5',
            iconVariants[variant]
          )}>
            <Icon className="w-full h-full" />
          </div>
        )}
        
        <div className="flex-1 min-w-0">
          <h3 className={cn(
            'text-lg font-semibold tracking-tight',
            titleVariants[variant]
          )}>
            {title}
          </h3>
          {description && (
            <p className={cn(
              'text-sm mt-1',
              descriptionVariants[variant]
            )}>
              {description}
            </p>
          )}
        </div>

        {collapsible && (
          <div className={cn(
            'flex-shrink-0 w-4 h-4 transition-transform duration-200',
            iconVariants[variant],
            !isExpanded && 'rotate-180'
          )}>
            <svg className="w-full h-full" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="18,15 12,9 6,15"></polyline>
            </svg>
          </div>
        )}
      </div>

      {/* Content */}
      {(!collapsible || isExpanded) && (
        <div className="px-4 pb-4 space-y-4 animate-in fade-in-50 slide-in-from-top-2 duration-200">
          {children}
        </div>
      )}
    </div>
  );
};