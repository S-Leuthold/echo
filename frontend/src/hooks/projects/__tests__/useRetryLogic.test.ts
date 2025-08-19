/**
 * Tests for useRetryLogic Hook
 */

import { renderHook, act, waitFor } from '@testing-library/react';
import { useRetryLogic, RetryConfigurations } from '../useRetryLogic';

// Mock the circuit breaker
jest.mock('@/utils/circuitBreaker', () => ({
  ExponentialBackoff: jest.fn().mockImplementation(() => ({
    reset: jest.fn(),
    execute: jest.fn(),
  })),
  circuitBreakers: {
    aiService: {
      execute: jest.fn(),
    },
  },
}));

// Mock timers
jest.useFakeTimers();

describe('useRetryLogic', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    jest.useFakeTimers();
  });

  it('should initialize with default state', () => {
    const { result } = renderHook(() => useRetryLogic());

    expect(result.current.retryState).toEqual({
      isRetrying: false,
      currentAttempt: 0,
      totalAttempts: 0,
      canRetry: true,
    });
  });

  it('should successfully execute operation on first try', async () => {
    const { result } = renderHook(() => useRetryLogic());
    const mockOperation = jest.fn().mockResolvedValue('success');
    const mockOnSuccess = jest.fn();

    await act(async () => {
      const promise = result.current.executeWithRetry({
        execute: mockOperation,
        onSuccess: mockOnSuccess,
      });

      const response = await promise;
      expect(response).toBe('success');
    });

    expect(mockOperation).toHaveBeenCalledTimes(1);
    expect(mockOnSuccess).toHaveBeenCalledWith('success');
    expect(result.current.retryState.isRetrying).toBe(false);
    expect(result.current.retryState.currentAttempt).toBe(1);
  });

  it('should retry on retryable errors', async () => {
    const { result } = renderHook(() => useRetryLogic({ 
      maxAttempts: 3,
      baseDelay: 100,
    }));

    const mockOperation = jest.fn()
      .mockRejectedValueOnce(new Error('Network timeout'))
      .mockRejectedValueOnce(new Error('Connection failed'))
      .mockResolvedValue('success');

    await act(async () => {
      const promise = result.current.executeWithRetry({
        execute: mockOperation,
      });

      // Fast-forward through retry delays
      jest.runAllTimers();

      const response = await promise;
      expect(response).toBe('success');
    });

    expect(mockOperation).toHaveBeenCalledTimes(3);
    expect(result.current.retryState.currentAttempt).toBe(3);
  });

  it('should not retry on non-retryable errors', async () => {
    const { result } = renderHook(() => useRetryLogic());
    const mockOperation = jest.fn().mockRejectedValue(new Error('Authentication failed'));

    await act(async () => {
      try {
        await result.current.executeWithRetry({
          execute: mockOperation,
        });
      } catch (error) {
        expect(error.message).toContain('Authentication failed');
      }
    });

    expect(mockOperation).toHaveBeenCalledTimes(1);
  });

  it('should respect custom retry condition', async () => {
    const { result } = renderHook(() => useRetryLogic({
      retryCondition: (error) => error.message.includes('custom-retry'),
    }));

    const mockOperation = jest.fn()
      .mockRejectedValueOnce(new Error('custom-retry error'))
      .mockResolvedValue('success');

    await act(async () => {
      const promise = result.current.executeWithRetry({
        execute: mockOperation,
      });

      jest.runAllTimers();
      const response = await promise;
      expect(response).toBe('success');
    });

    expect(mockOperation).toHaveBeenCalledTimes(2);
  });

  it('should call onRetryAttempt callback', async () => {
    const mockOnRetryAttempt = jest.fn();
    const { result } = renderHook(() => useRetryLogic({
      maxAttempts: 2,
      onRetryAttempt: mockOnRetryAttempt,
    }));

    const mockOperation = jest.fn()
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValue('success');

    await act(async () => {
      const promise = result.current.executeWithRetry({
        execute: mockOperation,
      });

      jest.runAllTimers();
      await promise;
    });

    expect(mockOnRetryAttempt).toHaveBeenCalledWith(1, expect.any(Error));
  });

  it('should call onMaxRetriesReached when retries exhausted', async () => {
    const mockOnMaxRetriesReached = jest.fn();
    const { result } = renderHook(() => useRetryLogic({
      maxAttempts: 2,
      onMaxRetriesReached: mockOnMaxRetriesReached,
    }));

    const mockOperation = jest.fn().mockRejectedValue(new Error('Network error'));

    await act(async () => {
      try {
        const promise = result.current.executeWithRetry({
          execute: mockOperation,
        });

        jest.runAllTimers();
        await promise;
      } catch (error) {
        // Expected to throw
      }
    });

    expect(mockOnMaxRetriesReached).toHaveBeenCalledWith(expect.any(Error));
    expect(result.current.retryState.canRetry).toBe(false);
  });

  it('should use fallback when retries exhausted', async () => {
    const { result } = renderHook(() => useRetryLogic({ maxAttempts: 1 }));
    const mockOperation = jest.fn().mockRejectedValue(new Error('Network error'));
    const mockFallback = jest.fn().mockReturnValue('fallback-result');

    await act(async () => {
      const promise = result.current.executeWithRetry({
        execute: mockOperation,
        fallback: mockFallback,
      });

      jest.runAllTimers();
      const response = await promise;
      expect(response).toBe('fallback-result');
    });

    expect(mockFallback).toHaveBeenCalled();
  });

  it('should calculate exponential backoff delays', () => {
    const { result } = renderHook(() => useRetryLogic({
      baseDelay: 1000,
      backoffMultiplier: 2,
      maxDelay: 10000,
    }));

    const delay1 = result.current.calculateNextRetryDelay(0);
    const delay2 = result.current.calculateNextRetryDelay(1);
    const delay3 = result.current.calculateNextRetryDelay(2);

    expect(delay1).toBeGreaterThanOrEqual(1000);
    expect(delay1).toBeLessThan(1200); // Base + 10% jitter

    expect(delay2).toBeGreaterThanOrEqual(2000);
    expect(delay2).toBeLessThan(2400); // 2x base + 10% jitter

    expect(delay3).toBeGreaterThanOrEqual(4000);
    expect(delay3).toBeLessThan(4800); // 4x base + 10% jitter
  });

  it('should cap delays at maxDelay', () => {
    const { result } = renderHook(() => useRetryLogic({
      baseDelay: 1000,
      backoffMultiplier: 2,
      maxDelay: 3000,
    }));

    const delay = result.current.calculateNextRetryDelay(5); // Would be 32000ms without cap
    expect(delay).toBeLessThan(3500); // Max + jitter
  });

  it('should cancel retry when requested', async () => {
    const { result } = renderHook(() => useRetryLogic());
    const mockOperation = jest.fn().mockRejectedValue(new Error('Network error'));

    await act(async () => {
      // Start retry operation
      result.current.executeWithRetry({
        execute: mockOperation,
      });

      // Cancel before retry happens
      result.current.cancelRetry();
    });

    expect(result.current.retryState.isRetrying).toBe(false);
    expect(result.current.retryState.canRetry).toBe(false);
  });

  it('should reset retry state', () => {
    const { result } = renderHook(() => useRetryLogic());

    act(() => {
      result.current.resetRetryState();
    });

    expect(result.current.retryState).toEqual({
      isRetrying: false,
      currentAttempt: 0,
      totalAttempts: 0,
      canRetry: true,
    });
  });

  it('should create retry-wrapped functions', async () => {
    const { result } = renderHook(() => useRetryLogic({ maxAttempts: 2 }));
    
    const originalFn = jest.fn()
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValue('success');

    const retryWrappedFn = result.current.withRetry(originalFn);

    await act(async () => {
      const response = await retryWrappedFn('arg1', 'arg2');
      jest.runAllTimers();
      expect(response).toBe('success');
    });

    expect(originalFn).toHaveBeenCalledWith('arg1', 'arg2');
    expect(originalFn).toHaveBeenCalledTimes(2);
  });

  it('should identify retryable errors correctly', () => {
    const { result } = renderHook(() => useRetryLogic());

    expect(result.current.isRetryableError(new Error('Network timeout'))).toBe(true);
    expect(result.current.isRetryableError(new Error('Connection failed'))).toBe(true);
    expect(result.current.isRetryableError(new Error('Service unavailable'))).toBe(true);
    expect(result.current.isRetryableError(new Error('HTTP 503'))).toBe(true);
    expect(result.current.isRetryableError(new Error('HTTP 502'))).toBe(true);
    expect(result.current.isRetryableError(new Error('HTTP 504'))).toBe(true);

    expect(result.current.isRetryableError(new Error('Authentication failed'))).toBe(false);
    expect(result.current.isRetryableError(new Error('Invalid input'))).toBe(false);
    expect(result.current.isRetryableError(new Error('HTTP 404'))).toBe(false);
  });
});

describe('RetryConfigurations', () => {
  it('should provide predefined configurations', () => {
    expect(RetryConfigurations.aiService).toEqual({
      maxAttempts: 3,
      baseDelay: 2000,
      maxDelay: 15000,
      enableCircuitBreaker: true,
      retryCondition: expect.any(Function),
    });

    expect(RetryConfigurations.apiService).toEqual({
      maxAttempts: 5,
      baseDelay: 1000,
      maxDelay: 10000,
      enableCircuitBreaker: false,
      retryCondition: expect.any(Function),
    });

    expect(RetryConfigurations.userAction).toEqual({
      maxAttempts: 2,
      baseDelay: 1500,
      maxDelay: 5000,
      enableCircuitBreaker: true,
      retryCondition: expect.any(Function),
    });

    expect(RetryConfigurations.background).toEqual({
      maxAttempts: 5,
      baseDelay: 5000,
      maxDelay: 60000,
      enableCircuitBreaker: false,
      retryCondition: expect.any(Function),
    });
  });

  it('should have working retry conditions', () => {
    // AI Service retry condition
    expect(RetryConfigurations.aiService.retryCondition!(new Error('timeout'))).toBe(true);
    expect(RetryConfigurations.aiService.retryCondition!(new Error('network error'))).toBe(true);
    expect(RetryConfigurations.aiService.retryCondition!(new Error('503 unavailable'))).toBe(true);
    expect(RetryConfigurations.aiService.retryCondition!(new Error('auth failed'))).toBe(false);

    // API Service retry condition
    expect(RetryConfigurations.apiService.retryCondition!(new Error('network'))).toBe(true);
    expect(RetryConfigurations.apiService.retryCondition!(new Error('502 bad gateway'))).toBe(true);
    expect(RetryConfigurations.apiService.retryCondition!(new Error('400 bad request'))).toBe(false);

    // User Action retry condition
    expect(RetryConfigurations.userAction.retryCondition!(new Error('timeout'))).toBe(true);
    expect(RetryConfigurations.userAction.retryCondition!(new Error('network'))).toBe(true);
    expect(RetryConfigurations.userAction.retryCondition!(new Error('validation error'))).toBe(false);

    // Background retry condition (more permissive)
    expect(RetryConfigurations.background.retryCondition!(new Error('server error'))).toBe(true);
    expect(RetryConfigurations.background.retryCondition!(new Error('auth failed'))).toBe(false);
    expect(RetryConfigurations.background.retryCondition!(new Error('permission denied'))).toBe(false);
    expect(RetryConfigurations.background.retryCondition!(new Error('404 not found'))).toBe(false);
    expect(RetryConfigurations.background.retryCondition!(new Error('400 bad request'))).toBe(false);
  });
});