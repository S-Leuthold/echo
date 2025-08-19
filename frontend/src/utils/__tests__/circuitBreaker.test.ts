/**
 * Circuit Breaker Tests
 */

import { CircuitBreaker, CircuitState, ExponentialBackoff } from '../circuitBreaker';

describe('CircuitBreaker', () => {
  let circuitBreaker: CircuitBreaker;

  beforeEach(() => {
    circuitBreaker = new CircuitBreaker('TestService', {
      failureThreshold: 2,
      recoveryTimeout: 1000,
      successThreshold: 1
    });
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('CLOSED state', () => {
    it('should allow operations in CLOSED state', async () => {
      const operation = jest.fn().mockResolvedValue('success');
      
      const result = await circuitBreaker.execute(operation);
      
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
      expect(circuitBreaker.getStats().state).toBe(CircuitState.CLOSED);
    });

    it('should transition to OPEN after failure threshold', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Service error'));
      
      // First failure
      await expect(circuitBreaker.execute(operation)).rejects.toThrow('Service error');
      expect(circuitBreaker.getStats().state).toBe(CircuitState.CLOSED);
      
      // Second failure should open circuit
      await expect(circuitBreaker.execute(operation)).rejects.toThrow('Service error');
      expect(circuitBreaker.getStats().state).toBe(CircuitState.OPEN);
    });
  });

  describe('OPEN state', () => {
    beforeEach(async () => {
      // Force circuit to OPEN state
      const failingOperation = jest.fn().mockRejectedValue(new Error('Service error'));
      await expect(circuitBreaker.execute(failingOperation)).rejects.toThrow();
      await expect(circuitBreaker.execute(failingOperation)).rejects.toThrow();
    });

    it('should reject operations immediately in OPEN state', async () => {
      const operation = jest.fn().mockResolvedValue('success');
      
      await expect(circuitBreaker.execute(operation)).rejects.toThrow('Circuit breaker TestService is OPEN');
      expect(operation).not.toHaveBeenCalled();
    });

    it('should use fallback in OPEN state', async () => {
      const operation = jest.fn().mockResolvedValue('success');
      const fallback = jest.fn().mockReturnValue('fallback result');
      
      const result = await circuitBreaker.execute(operation, fallback);
      
      expect(result).toBe('fallback result');
      expect(operation).not.toHaveBeenCalled();
      expect(fallback).toHaveBeenCalledTimes(1);
    });

    it('should transition to HALF_OPEN after recovery timeout', async () => {
      const operation = jest.fn().mockResolvedValue('success');
      
      // Fast-forward past recovery timeout
      jest.advanceTimersByTime(1500);
      
      const result = await circuitBreaker.execute(operation);
      
      expect(result).toBe('success');
      expect(circuitBreaker.getStats().state).toBe(CircuitState.CLOSED);
    });
  });

  describe('HALF_OPEN state', () => {
    beforeEach(async () => {
      // Force circuit to OPEN state
      const failingOperation = jest.fn().mockRejectedValue(new Error('Service error'));
      await expect(circuitBreaker.execute(failingOperation)).rejects.toThrow();
      await expect(circuitBreaker.execute(failingOperation)).rejects.toThrow();
      
      // Advance time to trigger HALF_OPEN
      jest.advanceTimersByTime(1500);
    });

    it('should transition to CLOSED on success', async () => {
      const operation = jest.fn().mockResolvedValue('success');
      
      await circuitBreaker.execute(operation);
      
      expect(circuitBreaker.getStats().state).toBe(CircuitState.CLOSED);
    });

    it('should transition back to OPEN on failure', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Still failing'));
      
      await expect(circuitBreaker.execute(operation)).rejects.toThrow('Still failing');
      expect(circuitBreaker.getStats().state).toBe(CircuitState.OPEN);
    });
  });

  describe('Statistics', () => {
    it('should track operation statistics', async () => {
      const successOperation = jest.fn().mockResolvedValue('success');
      const failOperation = jest.fn().mockRejectedValue(new Error('fail'));
      
      await circuitBreaker.execute(successOperation);
      await expect(circuitBreaker.execute(failOperation)).rejects.toThrow();
      
      const stats = circuitBreaker.getStats();
      expect(stats.totalAttempts).toBe(2);
      expect(stats.successes).toBe(1);
      expect(stats.failures).toBe(1);
    });

    it('should provide health status', () => {
      expect(circuitBreaker.isHealthy()).toBe(true);
      expect(circuitBreaker.getStatus()).toContain('Healthy');
    });
  });

  describe('Manual control', () => {
    it('should reset circuit breaker state', async () => {
      // Force to OPEN state
      const failingOperation = jest.fn().mockRejectedValue(new Error('Service error'));
      await expect(circuitBreaker.execute(failingOperation)).rejects.toThrow();
      await expect(circuitBreaker.execute(failingOperation)).rejects.toThrow();
      
      expect(circuitBreaker.getStats().state).toBe(CircuitState.OPEN);
      
      circuitBreaker.reset();
      
      expect(circuitBreaker.getStats().state).toBe(CircuitState.CLOSED);
      expect(circuitBreaker.getStats().failures).toBe(0);
      expect(circuitBreaker.getStats().totalAttempts).toBe(0);
    });
  });
});

describe('ExponentialBackoff', () => {
  let backoff: ExponentialBackoff;

  beforeEach(() => {
    backoff = new ExponentialBackoff(100, 1000, 3); // 100ms base, 1s max, 3 attempts
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should calculate exponential delays', () => {
    // Test the delay calculation without side effects
    const delay1 = backoff.getDelay(); // ~100ms
    const delay2 = backoff.getDelay(); // ~200ms
    const delay3 = backoff.getDelay(); // ~400ms
    
    expect(delay1).toBeGreaterThanOrEqual(100);
    expect(delay1).toBeLessThanOrEqual(150); // 100 + 10% jitter + buffer
    
    expect(delay2).toBeGreaterThanOrEqual(200);
    expect(delay2).toBeLessThanOrEqual(250); // 200 + 10% jitter + buffer
    
    expect(delay3).toBeGreaterThanOrEqual(400);
    expect(delay3).toBeLessThanOrEqual(500); // 400 + 10% jitter + buffer
  });

  it('should cap delays at maxDelay', () => {
    // Exhaust attempts to reach max delay
    backoff.getDelay();
    backoff.getDelay();
    const delay = backoff.getDelay();
    expect(delay).toBeLessThanOrEqual(1100); // Max + jitter
  });

  it('should throw after max attempts', () => {
    backoff.getDelay();
    backoff.getDelay();
    backoff.getDelay();
    
    expect(() => backoff.getDelay()).toThrow('Maximum retry attempts');
  });

  it('should execute with retries', async () => {
    let attempt = 0;
    const operation = jest.fn().mockImplementation(() => {
      attempt++;
      if (attempt < 3) {
        return Promise.reject(new Error('Temporary failure'));
      }
      return Promise.resolve('success');
    });

    const promise = backoff.execute(operation);
    
    // Fast-forward through retry delays
    jest.runAllTimers();
    
    const result = await promise;
    expect(result).toBe('success');
    expect(operation).toHaveBeenCalledTimes(3);
  }, 10000); // Increase timeout

  it('should fail after max attempts', async () => {
    const operation = jest.fn().mockRejectedValue(new Error('Persistent failure'));

    const promise = backoff.execute(operation);
    
    // Fast-forward through all retry delays
    jest.runAllTimers();
    
    await expect(promise).rejects.toThrow('Operation failed after 3 attempts');
    expect(operation).toHaveBeenCalledTimes(3);
  }, 10000); // Increase timeout

  it('should reset attempt counter on success', async () => {
    let attempt = 0;
    const operation = jest.fn().mockImplementation(() => {
      attempt++;
      if (attempt === 1) {
        return Promise.reject(new Error('First failure'));
      }
      return Promise.resolve('success');
    });

    const promise = backoff.execute(operation);
    jest.runAllTimers();
    
    await promise;
    
    expect(backoff.getCurrentAttempt()).toBe(0); // Should reset after success
  }, 10000); // Increase timeout
});