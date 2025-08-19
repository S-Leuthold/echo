/**
 * AutoSaveStatusIndicator - Real-Time Save Status Component
 * 
 * Provides subtle, unobtrusive feedback about draft auto-save status
 * matching the clean aesthetic of the existing ProjectWizardEnhanced.
 * 
 * Part of Phase 4B: Draft UI Components
 */

import React, { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Save, Clock, CheckCircle, AlertCircle, 
  Loader2, RefreshCw, CloudOff
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export type SaveStatus = 
  | 'idle'
  | 'saving'
  | 'saved'
  | 'error'
  | 'offline'
  | 'pending'
  | 'conflict';

interface AutoSaveStatusIndicatorProps {
  status: SaveStatus;
  lastSaved?: Date | null;
  error?: string | null;
  onRetry?: () => void;
  onManualSave?: () => void;
  className?: string;
  compact?: boolean;
}

const STATUS_CONFIG = {
  idle: {
    icon: Clock,
    text: 'Changes not saved',
    color: 'text-muted-foreground',
    bgColor: 'bg-muted/30',
    show: false
  },
  saving: {
    icon: Loader2,
    text: 'Saving...',
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    show: true,
    animate: true
  },
  saved: {
    icon: CheckCircle,
    text: 'Saved',
    color: 'text-green-600',
    bgColor: 'bg-green-50',
    show: true,
    autoHide: 3000
  },
  error: {
    icon: AlertCircle,
    text: 'Save failed',
    color: 'text-red-600',
    bgColor: 'bg-red-50',
    show: true
  },
  offline: {
    icon: CloudOff,
    text: 'Offline - will save when connected',
    color: 'text-orange-600',
    bgColor: 'bg-orange-50',
    show: true
  },
  pending: {
    icon: Clock,
    text: 'Pending changes',
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    show: true
  },
  conflict: {
    icon: AlertCircle,
    text: 'Merge conflicts detected',
    color: 'text-red-600',
    bgColor: 'bg-red-50',
    show: true
  }
} as const;

export const AutoSaveStatusIndicator: React.FC<AutoSaveStatusIndicatorProps> = ({
  status,
  lastSaved,
  error,
  onRetry,
  onManualSave,
  className = '',
  compact = false
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [showDetails, setShowDetails] = useState(false);

  const config = STATUS_CONFIG[status];

  // Auto-hide successful saves
  useEffect(() => {
    if (status === 'saved' && config.autoHide) {
      const timer = setTimeout(() => {
        setIsVisible(false);
      }, config.autoHide);
      
      return () => clearTimeout(timer);
    } else if (status !== 'saved') {
      setIsVisible(config.show);
    }
  }, [status, config.autoHide, config.show]);

  // Show component when status changes to something important
  useEffect(() => {
    if (config.show) {
      setIsVisible(true);
    }
  }, [status, config.show]);

  if (!isVisible || !config.show) {
    return null;
  }

  const Icon = config.icon;

  const formatLastSaved = (): string => {
    if (!lastSaved) return '';
    try {
      return `Last saved ${formatDistanceToNow(lastSaved, { addSuffix: true })}`;
    } catch {
      return 'Last saved recently';
    }
  };

  if (compact) {
    return (
      <div className={`flex items-center space-x-1 ${className}`}>
        <Icon 
          className={`w-3 h-3 ${config.color} ${config.animate ? 'animate-spin' : ''}`} 
        />
        {status === 'saved' && lastSaved && (
          <span className="text-xs text-muted-foreground">
            {formatLastSaved()}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`transition-all duration-200 ${className}`}>
      <div className={`rounded-md border px-3 py-2 ${config.bgColor} border-border/50`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Icon 
              className={`w-4 h-4 ${config.color} ${config.animate ? 'animate-spin' : ''}`} 
            />
            <span className={`text-sm font-medium ${config.color}`}>
              {config.text}
            </span>
            
            {status === 'saved' && lastSaved && (
              <span className="text-xs text-muted-foreground">
                • {formatLastSaved()}
              </span>
            )}
          </div>
          
          {/* Action buttons for error states */}
          {(status === 'error' || status === 'conflict' || status === 'offline') && (
            <div className="flex items-center space-x-1">
              {onRetry && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onRetry}
                  className="h-6 w-6 p-0"
                  title="Retry save"
                >
                  <RefreshCw className="w-3 h-3" />
                </Button>
              )}
              
              {onManualSave && status !== 'offline' && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onManualSave}
                  className="h-6 w-6 p-0"
                  title="Save manually"
                >
                  <Save className="w-3 h-3" />
                </Button>
              )}
            </div>
          )}
        </div>
        
        {/* Error details */}
        {error && status === 'error' && (
          <div className="mt-2 pt-2 border-t border-border/50">
            <p className="text-xs text-muted-foreground">
              {error}
            </p>
          </div>
        )}
        
        {/* Additional details for specific states */}
        {status === 'conflict' && (
          <div className="mt-2 pt-2 border-t border-border/50">
            <p className="text-xs text-muted-foreground">
              Multiple versions detected. Please resolve conflicts before continuing.
            </p>
          </div>
        )}
        
        {status === 'offline' && (
          <div className="mt-2 pt-2 border-t border-border/50">
            <p className="text-xs text-muted-foreground">
              Your changes are stored locally and will be saved when you're back online.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

// Simplified status badge for use in headers or toolbars
export const SaveStatusBadge: React.FC<Pick<AutoSaveStatusIndicatorProps, 'status' | 'lastSaved'>> = ({
  status,
  lastSaved
}) => {
  const config = STATUS_CONFIG[status];
  
  if (!config.show && status !== 'saved') {
    return null;
  }
  
  const Icon = config.icon;
  
  return (
    <Badge variant="secondary" className={`${config.bgColor} ${config.color} border-0`}>
      <Icon className={`w-3 h-3 mr-1 ${config.animate ? 'animate-spin' : ''}`} />
      <span className="text-xs">
        {status === 'saved' && lastSaved 
          ? `Saved ${formatDistanceToNow(lastSaved, { addSuffix: true })}` 
          : config.text
        }
      </span>
    </Badge>
  );
};

// Hook for managing auto-save status in parent components
export function useAutoSaveStatus() {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setSaving = () => {
    setStatus('saving');
    setError(null);
  };

  const setSaved = () => {
    setStatus('saved');
    setLastSaved(new Date());
    setError(null);
  };

  const setError = (errorMessage: string) => {
    setStatus('error');
    setError(errorMessage);
  };

  const setPending = () => {
    setStatus('pending');
    setError(null);
  };

  const setOffline = () => {
    setStatus('offline');
    setError(null);
  };

  const setConflict = () => {
    setStatus('conflict');
    setError(null);
  };

  const reset = () => {
    setStatus('idle');
    setError(null);
  };

  return {
    status,
    lastSaved,
    error,
    setSaving,
    setSaved,
    setError,
    setPending,
    setOffline,
    setConflict,
    reset
  };
}