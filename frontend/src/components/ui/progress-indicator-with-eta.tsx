/**
 * ProgressIndicatorWithETA - Smart Progress Visualization
 * 
 * Provides intelligent ETA calculation with multiple visualization styles,
 * maintaining your clean design aesthetic.
 * 
 * Part of Phase 6B: Enhanced User Feedback
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { 
  Clock, TrendingUp, CheckCircle, AlertTriangle,
  Loader2, Pause, Play, Square
} from 'lucide-react';
import { formatDistanceToNow, addMilliseconds } from 'date-fns';

export interface ProgressStep {
  id: string;
  label: string;
  status: 'pending' | 'active' | 'completed' | 'error' | 'skipped';
  progress?: number; // 0-100 for substeps
  duration?: number; // estimated duration in ms
  startTime?: Date;
  endTime?: Date;
}

interface ProgressIndicatorWithETAProps {
  steps: ProgressStep[];
  currentStepId?: string;
  overallProgress: number; // 0-100
  variant?: 'default' | 'compact' | 'detailed' | 'minimal';
  showETA?: boolean;
  showSteps?: boolean;
  showTimeElapsed?: boolean;
  title?: string;
  description?: string;
  onCancel?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  isPaused?: boolean;
  startTime?: Date;
  className?: string;
}

interface ETACalculation {
  estimatedCompletion: Date | null;
  timeRemaining: number; // milliseconds
  avgStepDuration: number;
  confidence: number; // 0-1
}

export const ProgressIndicatorWithETA: React.FC<ProgressIndicatorWithETAProps> = ({
  steps,
  currentStepId,
  overallProgress,
  variant = 'default',
  showETA = true,
  showSteps = true,
  showTimeElapsed = true,
  title,
  description,
  onCancel,
  onPause,
  onResume,
  isPaused = false,
  startTime = new Date(),
  className = ''
}) => {
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update current time every second for live ETA
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Calculate ETA based on progress and step durations
  const etaCalculation = useMemo((): ETACalculation => {
    const completedSteps = steps.filter(step => step.status === 'completed');
    const remainingSteps = steps.filter(step => step.status === 'pending');
    const currentStep = steps.find(step => step.id === currentStepId);

    if (completedSteps.length === 0 && !currentStep) {
      return {
        estimatedCompletion: null,
        timeRemaining: 0,
        avgStepDuration: 0,
        confidence: 0
      };
    }

    // Calculate average duration from completed steps
    let avgStepDuration = 0;
    let actualDurations: number[] = [];

    completedSteps.forEach(step => {
      if (step.startTime && step.endTime) {
        actualDurations.push(step.endTime.getTime() - step.startTime.getTime());
      } else if (step.duration) {
        actualDurations.push(step.duration);
      }
    });

    if (actualDurations.length > 0) {
      avgStepDuration = actualDurations.reduce((sum, duration) => sum + duration, 0) / actualDurations.length;
    } else {
      // Fallback to estimated durations
      const estimatedDurations = steps.filter(step => step.duration).map(step => step.duration!);
      if (estimatedDurations.length > 0) {
        avgStepDuration = estimatedDurations.reduce((sum, duration) => sum + duration, 0) / estimatedDurations.length;
      } else {
        avgStepDuration = 30000; // 30 second default
      }
    }

    // Estimate remaining time
    let timeRemaining = 0;

    // Add time for current step
    if (currentStep && currentStep.status === 'active') {
      const currentStepProgress = currentStep.progress || 0;
      const currentStepDuration = currentStep.duration || avgStepDuration;
      const currentStepRemaining = currentStepDuration * (1 - currentStepProgress / 100);
      timeRemaining += currentStepRemaining;
    }

    // Add time for remaining steps
    remainingSteps.forEach(step => {
      timeRemaining += step.duration || avgStepDuration;
    });

    // Adjust based on overall progress if available
    if (overallProgress > 0) {
      const progressBasedRemaining = ((100 - overallProgress) / overallProgress) * 
        (currentTime.getTime() - startTime.getTime());
      
      // Weighted average of step-based and progress-based estimates
      const confidence = Math.min(actualDurations.length / steps.length, 1);
      timeRemaining = (timeRemaining * confidence) + (progressBasedRemaining * (1 - confidence));
    }

    const estimatedCompletion = isPaused ? null : addMilliseconds(currentTime, timeRemaining);
    const confidenceScore = Math.min(
      actualDurations.length / Math.max(steps.length, 1) * 0.7 + 
      (overallProgress > 0 ? 0.3 : 0),
      1
    );

    return {
      estimatedCompletion,
      timeRemaining: Math.max(0, timeRemaining),
      avgStepDuration,
      confidence: confidenceScore
    };
  }, [steps, currentStepId, overallProgress, currentTime, startTime, isPaused]);

  const formatETA = (eta: ETACalculation): string => {
    if (!eta.estimatedCompletion || isPaused) {
      return isPaused ? 'Paused' : 'Calculating...';
    }

    const minutes = Math.ceil(eta.timeRemaining / (1000 * 60));
    
    if (minutes < 1) {
      return 'Less than 1 minute';
    } else if (minutes < 60) {
      return `${minutes} minute${minutes === 1 ? '' : 's'}`;
    } else {
      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;
      return `${hours}h ${remainingMinutes}m`;
    }
  };

  const getStatusIcon = (status: ProgressStep['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'active':
        return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      case 'error':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      default:
        return <div className="w-4 h-4 rounded-full border-2 border-muted-foreground/30" />;
    }
  };

  const getStatusColor = (status: ProgressStep['status']): string => {
    switch (status) {
      case 'completed':
        return 'text-green-600';
      case 'active':
        return 'text-blue-600';
      case 'error':
        return 'text-red-600';
      case 'skipped':
        return 'text-yellow-600';
      default:
        return 'text-muted-foreground';
    }
  };

  if (variant === 'minimal') {
    return (
      <div className={`flex items-center space-x-2 ${className}`}>
        <div className="w-full bg-muted rounded-full h-1.5">
          <div 
            className="bg-primary h-1.5 rounded-full transition-all duration-300"
            style={{ width: `${overallProgress}%` }}
          />
        </div>
        {showETA && (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatETA(etaCalculation)}
          </span>
        )}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className={`space-y-2 ${className}`}>
        {title && (
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{title}</span>
            {showETA && (
              <Badge variant="outline" className="text-xs">
                <Clock className="w-3 h-3 mr-1" />
                {formatETA(etaCalculation)}
              </Badge>
            )}
          </div>
        )}
        
        <div className="w-full bg-muted rounded-full h-2">
          <div 
            className={`h-2 rounded-full transition-all duration-300 ${
              isPaused ? 'bg-yellow-500' : 'bg-primary'
            }`}
            style={{ width: `${overallProgress}%` }}
          />
        </div>
        
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{overallProgress.toFixed(1)}% complete</span>
          {showTimeElapsed && (
            <span>
              Started {formatDistanceToNow(startTime, { addSuffix: true })}
            </span>
          )}
        </div>
      </div>
    );
  }

  // Default and detailed variants
  return (
    <Card className={className}>
      <CardContent className="p-4">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              {title && <h3 className="font-semibold">{title}</h3>}
              {description && (
                <p className="text-sm text-muted-foreground mt-1">{description}</p>
              )}
            </div>
            
            <div className="flex items-center space-x-2">
              {showETA && (
                <Badge variant="outline" className="text-xs">
                  <Clock className="w-3 h-3 mr-1" />
                  {formatETA(etaCalculation)}
                  {etaCalculation.confidence > 0 && (
                    <span className="ml-1 opacity-70">
                      ({Math.round(etaCalculation.confidence * 100)}%)
                    </span>
                  )}
                </Badge>
              )}
              
              {/* Control buttons */}
              <div className="flex space-x-1">
                {onPause && onResume && (
                  <button
                    onClick={isPaused ? onResume : onPause}
                    className="p-1 hover:bg-muted rounded"
                    title={isPaused ? 'Resume' : 'Pause'}
                  >
                    {isPaused ? (
                      <Play className="w-3 h-3" />
                    ) : (
                      <Pause className="w-3 h-3" />
                    )}
                  </button>
                )}
                
                {onCancel && (
                  <button
                    onClick={onCancel}
                    className="p-1 hover:bg-muted rounded text-red-500"
                    title="Cancel"
                  >
                    <Square className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Progress bar */}
          <div className="space-y-2">
            <div className="w-full bg-muted rounded-full h-2">
              <div 
                className={`h-2 rounded-full transition-all duration-300 ${
                  isPaused ? 'bg-yellow-500' : 'bg-primary'
                }`}
                style={{ width: `${overallProgress}%` }}
              />
            </div>
            
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{overallProgress.toFixed(1)}% complete</span>
              {showTimeElapsed && (
                <span>
                  Started {formatDistanceToNow(startTime, { addSuffix: true })}
                </span>
              )}
            </div>
          </div>

          {/* Steps list */}
          {showSteps && variant === 'detailed' && (
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Progress Steps</h4>
              <div className="space-y-1">
                {steps.map((step, index) => (
                  <div
                    key={step.id}
                    className={`flex items-center space-x-3 p-2 rounded ${
                      step.id === currentStepId ? 'bg-muted/50' : ''
                    }`}
                  >
                    {getStatusIcon(step.status)}
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className={`text-sm ${getStatusColor(step.status)}`}>
                          {step.label}
                        </span>
                        
                        {step.status === 'active' && step.progress !== undefined && (
                          <span className="text-xs text-muted-foreground">
                            {step.progress}%
                          </span>
                        )}
                      </div>
                      
                      {step.status === 'active' && step.progress !== undefined && (
                        <div className="w-full bg-muted rounded-full h-1 mt-1">
                          <div 
                            className="bg-blue-500 h-1 rounded-full transition-all duration-300"
                            style={{ width: `${step.progress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Summary stats */}
          {variant === 'detailed' && (
            <div className="pt-2 border-t border-border space-y-2">
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="flex items-center space-x-1">
                  <TrendingUp className="w-3 h-3 text-muted-foreground" />
                  <span className="text-muted-foreground">
                    {steps.filter(s => s.status === 'completed').length} of {steps.length} steps
                  </span>
                </div>
                
                {etaCalculation.avgStepDuration > 0 && (
                  <div className="flex items-center space-x-1">
                    <Clock className="w-3 h-3 text-muted-foreground" />
                    <span className="text-muted-foreground">
                      ~{Math.round(etaCalculation.avgStepDuration / 1000)}s per step
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};