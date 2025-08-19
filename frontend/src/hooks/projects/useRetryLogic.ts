/**
 * useRetryLogic Hook - Advanced Retry Logic for Project Creation
 * 
 * Provides intelligent retry mechanisms with exponential backoff,
 * circuit breaker integration, and context-aware fallbacks.
 * 
 * Part of Phase 2A improvement plan for enhanced resilience.
 */

import { useState, useCallback, useRef } from 'react';
import { ExponentialBackoff, circuitBreakers } from '@/utils/circuitBreaker';

export interface RetryConfig {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  enableCircuitBreaker: boolean;
  retryCondition?: (error: Error) => boolean;
  onRetryAttempt?: (attempt: number, error: Error) => void;
  onMaxRetriesReached?: (finalError: Error) => void;
}

export interface RetryState {
  isRetrying: boolean;
  currentAttempt: number;
  totalAttempts: number;
  lastError?: Error;
  nextRetryAt?: Date;
  canRetry: boolean;
}

export interface RetryOperation<T> {
  execute: () => Promise<T>;
  onSuccess?: (result: T) => void;
  onFailure?: (error: Error) => void;
  fallback?: () => Promise<T> | T;
}

const DEFAULT_CONFIG: RetryConfig = {
  maxAttempts: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 30000, // 30 seconds
  backoffMultiplier: 2,
  enableCircuitBreaker: true,
};

const RETRYABLE_ERROR_PATTERNS = [
  /network/i,
  /timeout/i,
  /connection/i,
  /temporary/i,
  /unavailable/i,
  /503/,
  /502/,
  /504/,
];

export function useRetryLogic(config: Partial<RetryConfig> = {}) {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };
  const backoffRef = useRef<ExponentialBackoff>();
  const timeoutRef = useRef<NodeJS.Timeout>();
  
  const [retryState, setRetryState] = useState<RetryState>({
    isRetrying: false,
    currentAttempt: 0,
    totalAttempts: 0,
    canRetry: true,
  });

  // Initialize backoff strategy
  if (!backoffRef.current) {
    backoffRef.current = new ExponentialBackoff(
      finalConfig.baseDelay,
      finalConfig.maxDelay,
      finalConfig.maxAttempts
    );
  }

  const isRetryableError = useCallback((error: Error): boolean => {
    // Use custom retry condition if provided
    if (finalConfig.retryCondition) {
      return finalConfig.retryCondition(error);
    }

    // Default retryable error detection
    const errorMessage = error.message.toLowerCase();
    return RETRYABLE_ERROR_PATTERNS.some(pattern => 
      pattern.test(errorMessage)
    );
  }, [finalConfig.retryCondition]);

  const calculateNextRetryDelay = useCallback((attempt: number): number => {
    const baseDelay = finalConfig.baseDelay * Math.pow(finalConfig.backoffMultiplier, attempt);
    const cappedDelay = Math.min(baseDelay, finalConfig.maxDelay);
    
    // Add jitter to prevent thundering herd
    const jitter = cappedDelay * 0.1 * Math.random();
    return cappedDelay + jitter;
  }, [finalConfig.baseDelay, finalConfig.backoffMultiplier, finalConfig.maxDelay]);

  const executeWithRetry = useCallback(async <T>(
    operation: RetryOperation<T>
  ): Promise<T> => {
    // Reset state at start of new operation
    setRetryState({
      isRetrying: false,
      currentAttempt: 0,
      totalAttempts: 0,
      canRetry: true,
    });

    let lastError: Error;
    
    for (let attempt = 0; attempt < finalConfig.maxAttempts; attempt++) {
      try {
        setRetryState(prev => ({
          ...prev,
          isRetrying: attempt > 0,
          currentAttempt: attempt + 1,
          totalAttempts: prev.totalAttempts + 1,
        }));

        // Execute with circuit breaker if enabled
        let result: T;
        if (finalConfig.enableCircuitBreaker) {
          result = await circuitBreakers.aiService.execute(
            operation.execute,
            operation.fallback
          );
        } else {
          result = await operation.execute();
        }

        // Success - reset retry state and call success handler
        setRetryState(prev => ({
          ...prev,
          isRetrying: false,
          lastError: undefined,
          nextRetryAt: undefined,
        }));

        if (backoffRef.current) {
          backoffRef.current.reset();
        }

        operation.onSuccess?.(result);
        return result;

      } catch (error) {
        lastError = error as Error;
        
        // Update state with current error
        setRetryState(prev => ({
          ...prev,
          lastError,
        }));

        // Call retry attempt handler
        finalConfig.onRetryAttempt?.(attempt + 1, lastError);

        // Check if we should retry this error
        if (!isRetryableError(lastError)) {
          console.warn('Non-retryable error encountered:', lastError.message);
          break;
        }

        // Check if we've reached max attempts
        if (attempt >= finalConfig.maxAttempts - 1) {
          console.warn('Max retry attempts reached:', finalConfig.maxAttempts);
          break;
        }

        // Calculate delay for next retry
        const delay = calculateNextRetryDelay(attempt);
        const nextRetryAt = new Date(Date.now() + delay);
        
        setRetryState(prev => ({
          ...prev,
          nextRetryAt,
        }));

        console.log(`Retry attempt ${attempt + 1} failed, retrying in ${delay}ms:`, lastError.message);

        // Wait before retry
        await new Promise(resolve => {
          timeoutRef.current = setTimeout(resolve, delay);
        });
      }
    }

    // All retries exhausted
    setRetryState(prev => ({
      ...prev,
      isRetrying: false,
      canRetry: false,
    }));

    finalConfig.onMaxRetriesReached?.(lastError!);
    operation.onFailure?.(lastError!);

    // Try fallback if available
    if (operation.fallback) {
      console.log('Executing fallback after retry exhaustion');
      return typeof operation.fallback === 'function' 
        ? await operation.fallback() 
        : operation.fallback;
    }

    throw new Error(`Operation failed after ${finalConfig.maxAttempts} attempts: ${lastError!.message}`);
  }, [
    finalConfig.maxAttempts,
    finalConfig.enableCircuitBreaker,
    finalConfig.onRetryAttempt,
    finalConfig.onMaxRetriesReached,
    isRetryableError,
    calculateNextRetryDelay,
  ]);

  const cancelRetry = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = undefined;
    }

    setRetryState(prev => ({
      ...prev,
      isRetrying: false,
      canRetry: false,
    }));
  }, []);

  const resetRetryState = useCallback(() => {
    if (backoffRef.current) {
      backoffRef.current.reset();
    }
    
    setRetryState({
      isRetrying: false,
      currentAttempt: 0,
      totalAttempts: 0,
      canRetry: true,
    });
  }, []);

  // Helper for creating retry-wrapped functions
  const withRetry = useCallback(<T extends any[], R>(
    fn: (...args: T) => Promise<R>,
    options: Partial<RetryOperation<R>> = {}
  ) => {
    return async (...args: T): Promise<R> => {
      return executeWithRetry({
        execute: () => fn(...args),
        ...options,
      });
    };
  }, [executeWithRetry]);

  // Cleanup on unmount
  const cleanup = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
  }, []);

  return {
    // State
    retryState,
    
    // Actions
    executeWithRetry,
    cancelRetry,
    resetRetryState,
    withRetry,
    cleanup,
    
    // Utilities
    isRetryableError,
    calculateNextRetryDelay,
  };
}

// Predefined retry configurations for common scenarios
export const RetryConfigurations = {
  // For AI service calls that might timeout
  aiService: {
    maxAttempts: 3,
    baseDelay: 2000,
    maxDelay: 15000,
    enableCircuitBreaker: true,
    retryCondition: (error: Error) => 
      /timeout|network|unavailable|503|502|504/i.test(error.message),
  },

  // For API calls that might have temporary issues
  apiService: {
    maxAttempts: 5,
    baseDelay: 1000,
    maxDelay: 10000,
    enableCircuitBreaker: false,
    retryCondition: (error: Error) => 
      /network|connection|502|503|504/i.test(error.message),
  },

  // For user-initiated actions (more conservative)
  userAction: {
    maxAttempts: 2,
    baseDelay: 1500,
    maxDelay: 5000,
    enableCircuitBreaker: true,
    retryCondition: (error: Error) => 
      /timeout|network/i.test(error.message),
  },

  // For background operations (more aggressive)
  background: {
    maxAttempts: 5,
    baseDelay: 5000,
    maxDelay: 60000,
    enableCircuitBreaker: false,
    retryCondition: (error: Error) => 
      !/auth|permission|404|400/i.test(error.message),
  },
} as const;

// Helper hook for specific use cases
export function useAIServiceRetry() {
  return useRetryLogic(RetryConfigurations.aiService);
}

export function useApiRetry() {
  return useRetryLogic(RetryConfigurations.apiService);
}

export function useUserActionRetry() {
  return useRetryLogic(RetryConfigurations.userAction);
}

export function useBackgroundRetry() {
  return useRetryLogic(RetryConfigurations.background);
}