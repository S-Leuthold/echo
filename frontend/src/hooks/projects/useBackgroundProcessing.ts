/**
 * useBackgroundProcessing Hook - Background Task Management
 * 
 * Manages background processing for AI enhancement and other async tasks
 * with queue management, progress tracking, and error recovery.
 * 
 * Part of Phase 2B improvement plan for non-blocking AI enhancement.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { useBackgroundRetry } from './useRetryLogic';

export interface BackgroundTask<T = any> {
  id: string;
  type: 'ai_enhancement' | 'data_processing' | 'validation' | 'export';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  payload: any;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  error?: Error;
  result?: T;
  progress: number;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  retryCount: number;
  maxRetries: number;
}

export interface BackgroundProcessingState {
  tasks: Map<string, BackgroundTask>;
  activeTaskId?: string;
  isProcessing: boolean;
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  overallProgress: number;
}

export interface TaskResult<T = any> {
  taskId: string;
  success: boolean;
  result?: T;
  error?: Error;
  duration: number;
}

export interface UseBackgroundProcessingReturn {
  // State
  state: BackgroundProcessingState;
  
  // Task Management
  addTask: <T>(task: Omit<BackgroundTask<T>, 'id' | 'createdAt' | 'progress' | 'status' | 'retryCount'>) => string;
  cancelTask: (taskId: string) => boolean;
  retryTask: (taskId: string) => boolean;
  clearCompleted: () => number;
  clearAll: () => void;
  
  // Processing Control
  startProcessing: () => void;
  stopProcessing: () => void;
  pauseProcessing: () => void;
  resumeProcessing: () => void;
  
  // Task Queries
  getTask: (taskId: string) => BackgroundTask | undefined;
  getTasksByType: (type: BackgroundTask['type']) => BackgroundTask[];
  getActiveTasks: () => BackgroundTask[];
  getFailedTasks: () => BackgroundTask[];
  
  // Event Handlers
  onTaskComplete: (callback: (result: TaskResult) => void) => void;
  onTaskError: (callback: (taskId: string, error: Error) => void) => void;
  onProgressUpdate: (callback: (taskId: string, progress: number) => void) => void;
}

// Task processors for different task types
type TaskProcessor<T = any> = (task: BackgroundTask<T>) => Promise<T>;

const TASK_PROCESSORS: Record<BackgroundTask['type'], TaskProcessor> = {
  ai_enhancement: async (task) => {
    // Simulate AI enhancement processing
    const { projectData, enhancementType } = task.payload;
    
    // Simulate progress updates
    for (let i = 0; i <= 100; i += 20) {
      await new Promise(resolve => setTimeout(resolve, 200));
      // Progress would be updated via callback in real implementation
    }
    
    return {
      enhanced_fields: {
        enhanced_summary: `Enhanced: ${projectData.summary || 'Project summary'}`,
        enhanced_workstreams: [
          { name: 'Planning', description: 'Enhanced planning phase' },
          { name: 'Execution', description: 'Enhanced execution phase' },
          { name: 'Review', description: 'Enhanced review phase' }
        ]
      },
      enhancement_type: enhancementType,
      processing_time: Date.now() - task.createdAt.getTime()
    };
  },

  data_processing: async (task) => {
    // Simulate data processing
    const { data, operation } = task.payload;
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    return {
      processed_data: `Processed ${operation}: ${JSON.stringify(data)}`,
      operation,
      timestamp: new Date().toISOString()
    };
  },

  validation: async (task) => {
    // Simulate validation
    const { data, rules } = task.payload;
    
    await new Promise(resolve => setTimeout(resolve, 500));
    
    return {
      is_valid: true,
      validation_results: rules.map((rule: string) => ({ rule, passed: true })),
      data
    };
  },

  export: async (task) => {
    // Simulate export processing
    const { data, format } = task.payload;
    
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    return {
      export_url: `https://example.com/exports/${task.id}.${format}`,
      format,
      size: Math.floor(Math.random() * 10000),
      created_at: new Date().toISOString()
    };
  }
};

export function useBackgroundProcessing(): UseBackgroundProcessingReturn {
  const [state, setState] = useState<BackgroundProcessingState>({
    tasks: new Map(),
    isProcessing: false,
    totalTasks: 0,
    completedTasks: 0,
    failedTasks: 0,
    overallProgress: 0,
  });

  const processingRef = useRef(false);
  const taskCompleteCallbacksRef = useRef<((result: TaskResult) => void)[]>([]);
  const taskErrorCallbacksRef = useRef<((taskId: string, error: Error) => void)[]>([]);
  const progressUpdateCallbacksRef = useRef<((taskId: string, progress: number) => void)[]>([]);
  
  const { executeWithRetry } = useBackgroundRetry();

  // Calculate overall progress
  const updateOverallProgress = useCallback((tasks: Map<string, BackgroundTask>) => {
    const taskArray = Array.from(tasks.values());
    if (taskArray.length === 0) return 0;
    
    const totalProgress = taskArray.reduce((sum, task) => sum + task.progress, 0);
    return Math.round(totalProgress / taskArray.length);
  }, []);

  // Update task and recalculate state
  const updateTask = useCallback((taskId: string, updates: Partial<BackgroundTask>) => {
    setState(prev => {
      const newTasks = new Map(prev.tasks);
      const existingTask = newTasks.get(taskId);
      
      if (!existingTask) return prev;
      
      const updatedTask = { ...existingTask, ...updates };
      newTasks.set(taskId, updatedTask);
      
      const taskArray = Array.from(newTasks.values());
      const completedTasks = taskArray.filter(t => t.status === 'completed').length;
      const failedTasks = taskArray.filter(t => t.status === 'failed').length;
      const overallProgress = updateOverallProgress(newTasks);
      
      return {
        ...prev,
        tasks: newTasks,
        completedTasks,
        failedTasks,
        overallProgress,
      };
    });
  }, [updateOverallProgress]);

  // Process a single task
  const processTask = useCallback(async (taskId: string): Promise<void> => {
    const task = state.tasks.get(taskId);
    if (!task || task.status !== 'pending') return;

    updateTask(taskId, { 
      status: 'running', 
      startedAt: new Date() 
    });

    try {
      const processor = TASK_PROCESSORS[task.type];
      if (!processor) {
        throw new Error(`No processor found for task type: ${task.type}`);
      }

      // Execute with retry logic
      const result = await executeWithRetry({
        execute: async () => {
          // Update progress during processing
          const progressInterval = setInterval(() => {
            const currentTask = state.tasks.get(taskId);
            if (currentTask && currentTask.status === 'running') {
              const newProgress = Math.min(currentTask.progress + 10, 90);
              updateTask(taskId, { progress: newProgress });
              
              // Notify progress callbacks
              progressUpdateCallbacksRef.current.forEach(callback => {
                callback(taskId, newProgress);
              });
            }
          }, 200);

          try {
            const result = await processor(task);
            clearInterval(progressInterval);
            return result;
          } catch (error) {
            clearInterval(progressInterval);
            throw error;
          }
        },
        
        onSuccess: (result) => {
          updateTask(taskId, {
            status: 'completed',
            completedAt: new Date(),
            progress: 100,
            result
          });

          const taskResult: TaskResult = {
            taskId,
            success: true,
            result,
            duration: Date.now() - task.createdAt.getTime()
          };

          // Notify completion callbacks
          taskCompleteCallbacksRef.current.forEach(callback => {
            callback(taskResult);
          });
        },

        onFailure: (error) => {
          updateTask(taskId, {
            status: 'failed',
            error,
            retryCount: task.retryCount + 1
          });

          const taskResult: TaskResult = {
            taskId,
            success: false,
            error,
            duration: Date.now() - task.createdAt.getTime()
          };

          // Notify error callbacks
          taskErrorCallbacksRef.current.forEach(callback => {
            callback(taskId, error);
          });

          taskCompleteCallbacksRef.current.forEach(callback => {
            callback(taskResult);
          });
        }
      });

    } catch (error) {
      // Final failure after retries
      updateTask(taskId, {
        status: 'failed',
        error: error as Error,
        retryCount: task.retryCount + 1
      });
    }
  }, [state.tasks, executeWithRetry, updateTask]);

  // Main processing loop
  const processQueue = useCallback(async () => {
    if (!processingRef.current) return;

    const pendingTasks = Array.from(state.tasks.values())
      .filter(task => task.status === 'pending')
      .sort((a, b) => {
        // Sort by priority (urgent > high > medium > low)
        const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
        const aPriority = priorityOrder[a.priority];
        const bPriority = priorityOrder[b.priority];
        
        if (aPriority !== bPriority) {
          return bPriority - aPriority;
        }
        
        // If same priority, sort by creation time
        return a.createdAt.getTime() - b.createdAt.getTime();
      });

    if (pendingTasks.length === 0) {
      // No tasks to process, check again later
      setTimeout(processQueue, 1000);
      return;
    }

    const nextTask = pendingTasks[0];
    setState(prev => ({ ...prev, activeTaskId: nextTask.id }));

    await processTask(nextTask.id);

    setState(prev => ({ ...prev, activeTaskId: undefined }));

    // Continue processing
    setTimeout(processQueue, 100);
  }, [state.tasks, processTask]);

  // Public API
  const addTask = useCallback(<T>(
    taskInput: Omit<BackgroundTask<T>, 'id' | 'createdAt' | 'progress' | 'status' | 'retryCount'>
  ): string => {
    const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const task: BackgroundTask<T> = {
      ...taskInput,
      id: taskId,
      createdAt: new Date(),
      progress: 0,
      status: 'pending',
      retryCount: 0,
    };

    setState(prev => {
      const newTasks = new Map(prev.tasks);
      newTasks.set(taskId, task);
      
      return {
        ...prev,
        tasks: newTasks,
        totalTasks: prev.totalTasks + 1,
      };
    });

    return taskId;
  }, []);

  const cancelTask = useCallback((taskId: string): boolean => {
    const task = state.tasks.get(taskId);
    if (!task || task.status === 'completed' || task.status === 'cancelled') {
      return false;
    }

    updateTask(taskId, { status: 'cancelled' });
    return true;
  }, [state.tasks, updateTask]);

  const retryTask = useCallback((taskId: string): boolean => {
    const task = state.tasks.get(taskId);
    if (!task || task.status !== 'failed') {
      return false;
    }

    if (task.retryCount >= task.maxRetries) {
      console.warn(`Task ${taskId} has exceeded max retries (${task.maxRetries})`);
      return false;
    }

    updateTask(taskId, { 
      status: 'pending', 
      error: undefined,
      progress: 0 
    });
    
    return true;
  }, [state.tasks, updateTask]);

  const startProcessing = useCallback(() => {
    if (processingRef.current) return;
    
    processingRef.current = true;
    setState(prev => ({ ...prev, isProcessing: true }));
    processQueue();
  }, [processQueue]);

  const stopProcessing = useCallback(() => {
    processingRef.current = false;
    setState(prev => ({ ...prev, isProcessing: false, activeTaskId: undefined }));
  }, []);

  const pauseProcessing = useCallback(() => {
    processingRef.current = false;
    setState(prev => ({ ...prev, isProcessing: false }));
  }, []);

  const resumeProcessing = useCallback(() => {
    if (!processingRef.current) {
      startProcessing();
    }
  }, [startProcessing]);

  const clearCompleted = useCallback((): number => {
    let removedCount = 0;
    
    setState(prev => {
      const newTasks = new Map(prev.tasks);
      
      for (const [taskId, task] of newTasks.entries()) {
        if (task.status === 'completed' || task.status === 'cancelled') {
          newTasks.delete(taskId);
          removedCount++;
        }
      }
      
      const taskArray = Array.from(newTasks.values());
      const completedTasks = taskArray.filter(t => t.status === 'completed').length;
      const failedTasks = taskArray.filter(t => t.status === 'failed').length;
      const overallProgress = updateOverallProgress(newTasks);
      
      return {
        ...prev,
        tasks: newTasks,
        totalTasks: prev.totalTasks - removedCount,
        completedTasks,
        failedTasks,
        overallProgress,
      };
    });
    
    return removedCount;
  }, [updateOverallProgress]);

  const clearAll = useCallback(() => {
    setState({
      tasks: new Map(),
      isProcessing: false,
      totalTasks: 0,
      completedTasks: 0,
      failedTasks: 0,
      overallProgress: 0,
    });
    stopProcessing();
  }, [stopProcessing]);

  // Query functions
  const getTask = useCallback((taskId: string) => {
    return state.tasks.get(taskId);
  }, [state.tasks]);

  const getTasksByType = useCallback((type: BackgroundTask['type']) => {
    return Array.from(state.tasks.values()).filter(task => task.type === type);
  }, [state.tasks]);

  const getActiveTasks = useCallback(() => {
    return Array.from(state.tasks.values()).filter(task => 
      task.status === 'running' || task.status === 'pending'
    );
  }, [state.tasks]);

  const getFailedTasks = useCallback(() => {
    return Array.from(state.tasks.values()).filter(task => task.status === 'failed');
  }, [state.tasks]);

  // Event handlers
  const onTaskComplete = useCallback((callback: (result: TaskResult) => void) => {
    taskCompleteCallbacksRef.current.push(callback);
  }, []);

  const onTaskError = useCallback((callback: (taskId: string, error: Error) => void) => {
    taskErrorCallbacksRef.current.push(callback);
  }, []);

  const onProgressUpdate = useCallback((callback: (taskId: string, progress: number) => void) => {
    progressUpdateCallbacksRef.current.push(callback);
  }, []);

  // Cleanup
  useEffect(() => {
    return () => {
      stopProcessing();
    };
  }, [stopProcessing]);

  return {
    state,
    addTask,
    cancelTask,
    retryTask,
    clearCompleted,
    clearAll,
    startProcessing,
    stopProcessing,
    pauseProcessing,
    resumeProcessing,
    getTask,
    getTasksByType,
    getActiveTasks,
    getFailedTasks,
    onTaskComplete,
    onTaskError,
    onProgressUpdate,
  };
}