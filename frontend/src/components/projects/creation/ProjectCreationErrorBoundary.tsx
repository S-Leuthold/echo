/**
 * ProjectCreationErrorBoundary - Specialized Error Boundary for Project Creation
 * 
 * Handles errors specific to the project creation workflow with:
 * - Draft preservation when errors occur
 * - Retry mechanisms with smart fallbacks
 * - Circuit breaker integration for AI services
 * - Local storage backup for form data
 * 
 * Part of Phase 1B improvement plan for enhanced project creation resilience.
 */

"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle, RefreshCw, Save, ArrowLeft, Lightbulb } from "lucide-react";
import { circuitBreakers, getCircuitBreakerHealth } from "@/utils/circuitBreaker";

interface Props {
  children: ReactNode;
  projectData?: Record<string, any>;
  onRetry?: () => void;
  onSaveDraft?: (data: Record<string, any>) => void;
  onGoBack?: () => void;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
  retryCount: number;
  lastErrorTime: number;
  circuitBreakerStatus?: Record<string, any>;
}

const MAX_RETRY_ATTEMPTS = 3;
const RETRY_COOLDOWN = 5000; // 5 seconds

export class ProjectCreationErrorBoundary extends Component<Props, State> {
  private draftTimer?: NodeJS.Timeout;
  
  public state: State = {
    hasError: false,
    retryCount: 0,
    lastErrorTime: 0,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { 
      hasError: true, 
      error,
      lastErrorTime: Date.now(),
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ProjectCreationErrorBoundary caught an error:', error, errorInfo);
    
    // Get circuit breaker status for context
    const circuitBreakerStatus = getCircuitBreakerHealth();
    this.setState({ circuitBreakerStatus });
    
    // Auto-save draft if project data exists
    if (this.props.projectData && this.props.onSaveDraft) {
      this.saveDraftToLocalStorage();
      this.props.onSaveDraft(this.props.projectData);
    }
    
    // Log error with context for debugging
    this.logErrorWithContext(error, errorInfo);
  }

  componentDidUpdate(prevProps: Props, prevState: State) {
    // If error state changes, clear any pending draft saves
    if (prevState.hasError !== this.state.hasError) {
      if (this.draftTimer) {
        clearTimeout(this.draftTimer);
        this.draftTimer = undefined;
      }
    }
  }

  componentWillUnmount() {
    if (this.draftTimer) {
      clearTimeout(this.draftTimer);
    }
  }

  private logErrorWithContext = (error: Error, errorInfo: ErrorInfo) => {
    const context = {
      timestamp: new Date().toISOString(),
      projectData: this.props.projectData,
      retryCount: this.state.retryCount,
      circuitBreakers: this.state.circuitBreakerStatus,
      userAgent: navigator.userAgent,
      url: window.location.href,
      errorInfo,
    };
    
    console.error('Project Creation Error Context:', context);
    
    // In production, this would send to error tracking service
    if (process.env.NODE_ENV === 'production') {
      // TODO: Send to error tracking service (Sentry, LogRocket, etc.)
    }
  };

  private saveDraftToLocalStorage = () => {
    if (!this.props.projectData) return;
    
    try {
      const draftKey = `echo_project_draft_${Date.now()}`;
      const draftData = {
        ...this.props.projectData,
        savedAt: new Date().toISOString(),
        errorOccurred: true,
      };
      
      localStorage.setItem(draftKey, JSON.stringify(draftData));
      localStorage.setItem('echo_latest_project_draft', draftKey);
      
      console.log('Project draft saved to localStorage:', draftKey);
    } catch (error) {
      console.warn('Failed to save draft to localStorage:', error);
    }
  };

  private handleRetry = () => {
    const now = Date.now();
    const timeSinceLastError = now - this.state.lastErrorTime;
    
    // Enforce retry cooldown
    if (timeSinceLastError < RETRY_COOLDOWN) {
      return;
    }
    
    // Check if we've exceeded max retries
    if (this.state.retryCount >= MAX_RETRY_ATTEMPTS) {
      console.warn('Max retry attempts exceeded for project creation');
      return;
    }
    
    this.setState(prev => ({
      hasError: false,
      error: undefined,
      retryCount: prev.retryCount + 1,
      lastErrorTime: now,
    }));
    
    // Call custom retry handler if provided
    this.props.onRetry?.();
  };

  private handleSaveDraft = () => {
    if (this.props.projectData && this.props.onSaveDraft) {
      this.saveDraftToLocalStorage();
      this.props.onSaveDraft(this.props.projectData);
    }
  };

  private handleGoBack = () => {
    // Save draft before going back
    this.handleSaveDraft();
    this.props.onGoBack?.();
  };

  private canRetry = (): boolean => {
    const now = Date.now();
    const timeSinceLastError = now - this.state.lastErrorTime;
    
    return (
      this.state.retryCount < MAX_RETRY_ATTEMPTS &&
      timeSinceLastError >= RETRY_COOLDOWN
    );
  };

  private renderErrorDetails = () => {
    if (process.env.NODE_ENV !== 'development' || !this.state.error) {
      return null;
    }

    return (
      <details className="mt-4 text-left">
        <summary className="cursor-pointer text-sm font-medium text-red-800 hover:text-red-900">
          Error Details (Development Only)
        </summary>
        <div className="mt-2 space-y-2">
          <pre className="text-xs bg-red-100 p-2 rounded overflow-auto max-h-32 border">
            {this.state.error.message}
            {'\n'}
            {this.state.error.stack}
          </pre>
          
          {this.state.circuitBreakerStatus && (
            <div className="text-xs bg-orange-100 p-2 rounded border">
              <div className="font-medium mb-1">Circuit Breaker Status:</div>
              <pre>{JSON.stringify(this.state.circuitBreakerStatus, null, 2)}</pre>
            </div>
          )}
        </div>
      </details>
    );
  };

  private renderServiceStatus = () => {
    if (!this.state.circuitBreakerStatus) return null;

    const hasUnhealthyService = Object.values(this.state.circuitBreakerStatus).some(
      (status: any) => !status.healthy
    );

    if (!hasUnhealthyService) return null;

    return (
      <Alert className="mt-4 border-orange-200 bg-orange-50/30">
        <Lightbulb className="h-4 w-4 text-orange-600" />
        <AlertTitle className="text-orange-900">Service Status</AlertTitle>
        <AlertDescription className="text-orange-800">
          Some AI services are currently experiencing issues. Your project data is safe,
          and you can continue working offline or retry when services recover.
        </AlertDescription>
      </Alert>
    );
  };

  public render() {
    if (this.state.hasError) {
      // Show custom fallback if provided
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const cooldownRemaining = Math.max(
        0, 
        RETRY_COOLDOWN - (Date.now() - this.state.lastErrorTime)
      );

      // Default error UI for project creation
      return (
        <div className="w-full max-w-2xl mx-auto p-4">
          <Card className="border-red-200 bg-red-50/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-900">
                <AlertTriangle className="w-5 h-5" />
                Project Creation Error
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-red-700">
                  An error occurred while creating your project. Don't worry - your progress has been saved automatically.
                </p>
                
                {this.state.retryCount > 0 && (
                  <p className="text-xs text-red-600 mt-2">
                    Retry attempt {this.state.retryCount} of {MAX_RETRY_ATTEMPTS}
                  </p>
                )}
              </div>

              {this.renderServiceStatus()}
              {this.renderErrorDetails()}

              <div className="flex flex-wrap gap-2 pt-2">
                {this.canRetry() && (
                  <Button 
                    onClick={this.handleRetry}
                    variant="default"
                    size="sm"
                    className="flex items-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Try Again
                  </Button>
                )}
                
                {!this.canRetry() && cooldownRemaining > 0 && (
                  <Button 
                    disabled
                    variant="outline"
                    size="sm"
                    className="flex items-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Retry in {Math.ceil(cooldownRemaining / 1000)}s
                  </Button>
                )}

                {this.props.projectData && (
                  <Button 
                    onClick={this.handleSaveDraft}
                    variant="outline"
                    size="sm"
                    className="flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    Save Draft
                  </Button>
                )}

                {this.props.onGoBack && (
                  <Button 
                    onClick={this.handleGoBack}
                    variant="outline"
                    size="sm"
                    className="flex items-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Go Back
                  </Button>
                )}

                <Button 
                  onClick={() => window.location.reload()}
                  variant="secondary"
                  size="sm"
                >
                  Refresh Page
                </Button>
              </div>

              {this.state.retryCount >= MAX_RETRY_ATTEMPTS && (
                <Alert className="border-yellow-200 bg-yellow-50/30">
                  <AlertTriangle className="h-4 w-4 text-yellow-600" />
                  <AlertTitle className="text-yellow-900">Maximum Retries Reached</AlertTitle>
                  <AlertDescription className="text-yellow-800">
                    We've tried multiple times to recover from this error. Please save your draft
                    and try again later, or contact support if the issue persists.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

// Higher-order component for easy integration
export const withProjectCreationErrorBoundary = <P extends object>(
  Component: React.ComponentType<P>,
  errorBoundaryProps?: Omit<Props, 'children'>
) => {
  const WrappedComponent = (props: P) => (
    <ProjectCreationErrorBoundary {...errorBoundaryProps}>
      <Component {...props} />
    </ProjectCreationErrorBoundary>
  );
  
  WrappedComponent.displayName = `withProjectCreationErrorBoundary(${Component.displayName || Component.name})`;
  
  return WrappedComponent;
};

// Utility functions for draft management
export const ProjectDraftUtils = {
  saveCurrentDraft: (projectData: Record<string, any>) => {
    try {
      const draftKey = `echo_project_draft_${Date.now()}`;
      const draftData = {
        ...projectData,
        savedAt: new Date().toISOString(),
        autoSaved: true,
      };
      
      localStorage.setItem(draftKey, JSON.stringify(draftData));
      localStorage.setItem('echo_latest_project_draft', draftKey);
      
      return draftKey;
    } catch (error) {
      console.warn('Failed to save project draft:', error);
      return null;
    }
  },

  getLatestDraft: () => {
    try {
      const latestDraftKey = localStorage.getItem('echo_latest_project_draft');
      if (!latestDraftKey) return null;
      
      const draftData = localStorage.getItem(latestDraftKey);
      return draftData ? JSON.parse(draftData) : null;
    } catch (error) {
      console.warn('Failed to retrieve latest draft:', error);
      return null;
    }
  },

  clearDrafts: () => {
    try {
      const keys = Object.keys(localStorage).filter(key => 
        key.startsWith('echo_project_draft_')
      );
      
      keys.forEach(key => localStorage.removeItem(key));
      localStorage.removeItem('echo_latest_project_draft');
      
      return keys.length;
    } catch (error) {
      console.warn('Failed to clear drafts:', error);
      return 0;
    }
  }
};

export default ProjectCreationErrorBoundary;