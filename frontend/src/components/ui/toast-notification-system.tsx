/**
 * Toast Notification System - Enhanced User Feedback
 * 
 * Provides stacked notifications with action buttons, grouping,
 * and advanced notification management in your clean design style.
 * 
 * Part of Phase 6B: Enhanced User Feedback
 */

import React, { useState, useEffect, useCallback, createContext, useContext } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  CheckCircle, AlertTriangle, Info, X, 
  Loader2, Clock, ChevronDown, ChevronUp
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export interface ToastNotification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info' | 'loading';
  title: string;
  description?: string;
  duration?: number; // in milliseconds, 0 for persistent
  action?: {
    label: string;
    onClick: () => void;
  };
  group?: string; // for grouping related notifications
  timestamp: Date;
  progress?: number; // for loading notifications (0-100)
}

interface ToastContextType {
  notifications: ToastNotification[];
  addNotification: (notification: Omit<ToastNotification, 'id' | 'timestamp'>) => string;
  removeNotification: (id: string) => void;
  updateNotification: (id: string, updates: Partial<ToastNotification>) => void;
  clearAll: () => void;
  clearGroup: (group: string) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

interface ToastProviderProps {
  children: React.ReactNode;
  maxNotifications?: number;
  defaultDuration?: number;
}

export const ToastProvider: React.FC<ToastProviderProps> = ({
  children,
  maxNotifications = 5,
  defaultDuration = 5000
}) => {
  const [notifications, setNotifications] = useState<ToastNotification[]>([]);

  const addNotification = useCallback((notification: Omit<ToastNotification, 'id' | 'timestamp'>): string => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newNotification: ToastNotification = {
      ...notification,
      id,
      timestamp: new Date(),
      duration: notification.duration ?? (notification.type === 'loading' ? 0 : defaultDuration)
    };

    setNotifications(prev => {
      const updated = [newNotification, ...prev];
      
      // Remove oldest if we exceed max notifications
      if (updated.length > maxNotifications) {
        return updated.slice(0, maxNotifications);
      }
      
      return updated;
    });

    // Auto-remove after duration (if not persistent)
    if (newNotification.duration > 0) {
      setTimeout(() => {
        removeNotification(id);
      }, newNotification.duration);
    }

    return id;
  }, [defaultDuration, maxNotifications]);

  const removeNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(notification => notification.id !== id));
  }, []);

  const updateNotification = useCallback((id: string, updates: Partial<ToastNotification>) => {
    setNotifications(prev => prev.map(notification => 
      notification.id === id 
        ? { ...notification, ...updates }
        : notification
    ));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  const clearGroup = useCallback((group: string) => {
    setNotifications(prev => prev.filter(notification => notification.group !== group));
  }, []);

  const contextValue: ToastContextType = {
    notifications,
    addNotification,
    removeNotification,
    updateNotification,
    clearAll,
    clearGroup
  };

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <ToastContainer />
    </ToastContext.Provider>
  );
};

const ToastContainer: React.FC = () => {
  const { notifications, removeNotification, clearAll } = useToast();
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  // Group notifications
  const groupedNotifications = notifications.reduce((groups, notification) => {
    const group = notification.group || 'default';
    if (!groups[group]) {
      groups[group] = [];
    }
    groups[group].push(notification);
    return groups;
  }, {} as Record<string, ToastNotification[]>);

  const toggleGroupCollapse = (group: string) => {
    setCollapsedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(group)) {
        newSet.delete(group);
      } else {
        newSet.add(group);
      }
      return newSet;
    });
  };

  if (notifications.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 space-y-2 max-w-sm">
      {/* Clear all button */}
      {notifications.length > 2 && (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={clearAll}
            className="h-6 text-xs text-muted-foreground hover:text-foreground"
          >
            Clear all ({notifications.length})
          </Button>
        </div>
      )}

      {/* Grouped notifications */}
      {Object.entries(groupedNotifications).map(([groupName, groupNotifications]) => (
        <div key={groupName} className="space-y-2">
          {/* Group header (if multiple groups) */}
          {Object.keys(groupedNotifications).length > 1 && groupName !== 'default' && (
            <div className="flex items-center justify-between px-3 py-1 bg-muted/30 rounded-md">
              <span className="text-xs font-medium text-muted-foreground capitalize">
                {groupName}
              </span>
              <div className="flex items-center space-x-1">
                <Badge variant="secondary" className="text-xs">
                  {groupNotifications.length}
                </Badge>
                {groupNotifications.length > 1 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleGroupCollapse(groupName)}
                    className="h-5 w-5 p-0"
                  >
                    {collapsedGroups.has(groupName) ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronUp className="w-3 h-3" />
                    )}
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Notifications in group */}
          {(!collapsedGroups.has(groupName) || groupNotifications.length === 1) && (
            <div className="space-y-2">
              {groupNotifications.map((notification) => (
                <ToastNotificationItem
                  key={notification.id}
                  notification={notification}
                  onDismiss={() => removeNotification(notification.id)}
                />
              ))}
            </div>
          )}

          {/* Collapsed group summary */}
          {collapsedGroups.has(groupName) && groupNotifications.length > 1 && (
            <div className="px-3 py-2 bg-muted/50 rounded-md border border-border">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  {groupNotifications.length} notifications in {groupName}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleGroupCollapse(groupName)}
                  className="h-6 text-xs"
                >
                  Show
                </Button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

interface ToastNotificationItemProps {
  notification: ToastNotification;
  onDismiss: () => void;
}

const ToastNotificationItem: React.FC<ToastNotificationItemProps> = ({
  notification,
  onDismiss
}) => {
  const [isVisible, setIsVisible] = useState(true);

  const handleDismiss = () => {
    setIsVisible(false);
    setTimeout(onDismiss, 200); // Allow exit animation
  };

  const getIcon = () => {
    switch (notification.type) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'error':
        return <AlertTriangle className="w-5 h-5 text-red-500" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'loading':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
      default:
        return <Info className="w-5 h-5 text-blue-500" />;
    }
  };

  const getBorderColor = () => {
    switch (notification.type) {
      case 'success':
        return 'border-l-green-500';
      case 'error':
        return 'border-l-red-500';
      case 'warning':
        return 'border-l-yellow-500';
      case 'loading':
        return 'border-l-blue-500';
      default:
        return 'border-l-blue-500';
    }
  };

  return (
    <div
      className={`
        transition-all duration-200 transform
        ${isVisible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}
      `}
    >
      <div className={`
        bg-card border border-border rounded-lg shadow-lg p-4 border-l-4 ${getBorderColor()}
        max-w-sm relative
      `}>
        <div className="flex items-start space-x-3">
          <div className="flex-shrink-0 mt-0.5">
            {getIcon()}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-medium text-foreground">
                  {notification.title}
                </h4>
                
                {notification.description && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {notification.description}
                  </p>
                )}
                
                {/* Progress bar for loading notifications */}
                {notification.type === 'loading' && notification.progress !== undefined && (
                  <div className="mt-2">
                    <div className="w-full bg-muted rounded-full h-1.5">
                      <div 
                        className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
                        style={{ width: `${notification.progress}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground mt-1 block">
                      {notification.progress}% complete
                    </span>
                  </div>
                )}
                
                {/* Timestamp */}
                <div className="flex items-center space-x-2 mt-2 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  <span>
                    {formatDistanceToNow(notification.timestamp, { addSuffix: true })}
                  </span>
                </div>
              </div>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDismiss}
                className="h-6 w-6 p-0 ml-2 flex-shrink-0"
              >
                <X className="w-3 h-3" />
              </Button>
            </div>
            
            {/* Action button */}
            {notification.action && (
              <Button
                variant="outline"
                size="sm"
                onClick={notification.action.onClick}
                className="mt-3 h-7 text-xs"
              >
                {notification.action.label}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Convenience hook for common toast patterns
export const useToastActions = () => {
  const { addNotification, updateNotification } = useToast();

  const showSuccess = useCallback((title: string, description?: string, action?: ToastNotification['action']) => {
    return addNotification({
      type: 'success',
      title,
      description,
      action
    });
  }, [addNotification]);

  const showError = useCallback((title: string, description?: string, action?: ToastNotification['action']) => {
    return addNotification({
      type: 'error',
      title,
      description,
      action,
      duration: 0 // Errors persist until dismissed
    });
  }, [addNotification]);

  const showWarning = useCallback((title: string, description?: string, action?: ToastNotification['action']) => {
    return addNotification({
      type: 'warning',
      title,
      description,
      action
    });
  }, [addNotification]);

  const showInfo = useCallback((title: string, description?: string, action?: ToastNotification['action']) => {
    return addNotification({
      type: 'info',
      title,
      description,
      action
    });
  }, [addNotification]);

  const showLoading = useCallback((title: string, description?: string, group?: string) => {
    return addNotification({
      type: 'loading',
      title,
      description,
      group,
      duration: 0 // Loading notifications persist until updated
    });
  }, [addNotification]);

  const updateProgress = useCallback((id: string, progress: number, description?: string) => {
    updateNotification(id, { progress, description });
  }, [updateNotification]);

  const completeLoading = useCallback((id: string, title: string, description?: string) => {
    updateNotification(id, {
      type: 'success',
      title,
      description,
      duration: 3000
    });
  }, [updateNotification]);

  const failLoading = useCallback((id: string, title: string, description?: string, action?: ToastNotification['action']) => {
    updateNotification(id, {
      type: 'error',
      title,
      description,
      action,
      duration: 0
    });
  }, [updateNotification]);

  return {
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showLoading,
    updateProgress,
    completeLoading,
    failLoading
  };
};