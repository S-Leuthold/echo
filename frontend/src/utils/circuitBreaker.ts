/**
 * Circuit Breaker Pattern Implementation
 * 
 * Prevents cascading failures by monitoring service health and providing
 * automatic fallback mechanisms when services are unavailable.
 */

export enum CircuitState {
  CLOSED = 'CLOSED',     // Normal operation
  OPEN = 'OPEN',         // Circuit open, failing fast
  HALF_OPEN = 'HALF_OPEN' // Testing if service recovered
}

export interface CircuitBreakerConfig {
  failureThreshold: number;      // Number of failures to open circuit
  recoveryTimeout: number;       // Time to wait before trying again (ms)
  monitoringWindow: number;      // Window for failure tracking (ms)
  successThreshold: number;      // Successes needed to close circuit
}

export interface CircuitBreakerStats {
  state: CircuitState;
  failures: number;
  successes: number;
  lastFailureTime: number;
  totalAttempts: number;
  uptime: number;
}

const DEFAULT_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 3,     // Open after 3 failures
  recoveryTimeout: 30000,  // Wait 30 seconds before retry
  monitoringWindow: 60000, // Track failures over 1 minute
  successThreshold: 2      // Need 2 successes to close
};

export class CircuitBreaker {
  private state: CircuitState = CircuitState.CLOSED;
  private failures: number = 0;
  private successes: number = 0;
  private lastFailureTime: number = 0;
  private lastSuccessTime: number = 0;
  private totalAttempts: number = 0;
  private config: CircuitBreakerConfig;
  private name: string;

  constructor(name: string, config: Partial<CircuitBreakerConfig> = {}) {
    this.name = name;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Execute a function with circuit breaker protection
   */
  async execute<T>(
    operation: () => Promise<T>,
    fallback?: () => Promise<T> | T
  ): Promise<T> {
    this.totalAttempts++;

    // Check if circuit should allow the call
    if (!this.canExecute()) {
      if (fallback) {
        console.warn(`Circuit breaker ${this.name} is OPEN, using fallback`);
        return typeof fallback === 'function' ? await fallback() : fallback;
      }
      throw new Error(`Circuit breaker ${this.name} is OPEN - service unavailable`);
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      
      if (fallback) {
        console.warn(`Circuit breaker ${this.name} operation failed, using fallback:`, error);
        return typeof fallback === 'function' ? await fallback() : fallback;
      }
      
      throw error;
    }
  }

  /**
   * Check if the circuit allows execution
   */
  private canExecute(): boolean {
    const now = Date.now();

    switch (this.state) {
      case CircuitState.CLOSED:
        return true;

      case CircuitState.OPEN:
        if (now - this.lastFailureTime >= this.config.recoveryTimeout) {
          this.state = CircuitState.HALF_OPEN;
          this.successes = 0; // Reset success counter for half-open test
          console.log(`Circuit breaker ${this.name} transitioning to HALF_OPEN`);
          return true;
        }
        return false;

      case CircuitState.HALF_OPEN:
        return true;

      default:
        return false;
    }
  }

  /**
   * Handle successful operation
   */
  private onSuccess(): void {
    this.lastSuccessTime = Date.now();
    this.successes++;

    if (this.state === CircuitState.HALF_OPEN) {
      if (this.successes >= this.config.successThreshold) {
        this.state = CircuitState.CLOSED;
        this.failures = 0;
        console.log(`Circuit breaker ${this.name} transitioning to CLOSED`);
      }
    } else if (this.state === CircuitState.CLOSED) {
      // Reset failure count on success in closed state
      this.failures = 0;
    }
  }

  /**
   * Handle failed operation
   */
  private onFailure(): void {
    const now = Date.now();
    this.lastFailureTime = now;
    this.failures++;

    // Clean old failures outside monitoring window
    if (this.state === CircuitState.CLOSED) {
      if (this.failures >= this.config.failureThreshold) {
        this.state = CircuitState.OPEN;
        console.warn(`Circuit breaker ${this.name} transitioning to OPEN after ${this.failures} failures`);
      }
    } else if (this.state === CircuitState.HALF_OPEN) {
      this.state = CircuitState.OPEN;
      console.warn(`Circuit breaker ${this.name} returning to OPEN after half-open failure`);
    }
  }

  /**
   * Get current circuit breaker statistics
   */
  getStats(): CircuitBreakerStats {
    const now = Date.now();
    return {
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      lastFailureTime: this.lastFailureTime,
      totalAttempts: this.totalAttempts,
      uptime: this.lastFailureTime > 0 ? 
        ((now - this.lastFailureTime) / now) * 100 : 100
    };
  }

  /**
   * Manually reset the circuit breaker
   */
  reset(): void {
    this.state = CircuitState.CLOSED;
    this.failures = 0;
    this.successes = 0;
    this.totalAttempts = 0;
    console.log(`Circuit breaker ${this.name} manually reset`);
  }

  /**
   * Check if circuit is healthy
   */
  isHealthy(): boolean {
    return this.state === CircuitState.CLOSED;
  }

  /**
   * Get human-readable status
   */
  getStatus(): string {
    const stats = this.getStats();
    switch (stats.state) {
      case CircuitState.CLOSED:
        return `✅ Healthy (${stats.totalAttempts} total attempts)`;
      case CircuitState.OPEN:
        return `❌ Service unavailable (${stats.failures} failures)`;
      case CircuitState.HALF_OPEN:
        return `⚠️ Testing service recovery (${stats.successes}/${this.config.successThreshold} successes)`;
      default:
        return '❓ Unknown state';
    }
  }
}

/**
 * Exponential backoff utility for retry logic
 */
export class ExponentialBackoff {
  private attempt: number = 0;
  private baseDelay: number;
  private maxDelay: number;
  private maxAttempts: number;

  constructor(
    baseDelay: number = 1000,    // Start with 1 second
    maxDelay: number = 30000,    // Cap at 30 seconds
    maxAttempts: number = 5      // Maximum retry attempts
  ) {
    this.baseDelay = baseDelay;
    this.maxDelay = maxDelay;
    this.maxAttempts = maxAttempts;
  }

  /**
   * Get delay for current attempt
   */
  getDelay(): number {
    if (this.attempt >= this.maxAttempts) {
      throw new Error(`Maximum retry attempts (${this.maxAttempts}) exceeded`);
    }

    const delay = Math.min(
      this.baseDelay * Math.pow(2, this.attempt),
      this.maxDelay
    );

    this.attempt++; // Increment attempt after calculating delay
    
    // Add jitter to prevent thundering herd
    const jitter = delay * 0.1 * Math.random();
    return delay + jitter;
  }

  /**
   * Execute with exponential backoff
   */
  async execute<T>(operation: () => Promise<T>): Promise<T> {
    this.attempt = 0; // Reset attempt counter at start
    
    while (this.attempt < this.maxAttempts) {
      try {
        const result = await operation();
        this.reset(); // Reset on success
        return result;
      } catch (error) {
        if (this.attempt + 1 >= this.maxAttempts) {
          throw new Error(`Operation failed after ${this.maxAttempts} attempts: ${error}`);
        }

        const currentAttempt = this.attempt;
        const delay = Math.min(
          this.baseDelay * Math.pow(2, currentAttempt),
          this.maxDelay
        );
        
        // Add jitter to prevent thundering herd
        const jitter = delay * 0.1 * Math.random();
        const finalDelay = delay + jitter;
        
        this.attempt++;
        console.warn(`Attempt ${this.attempt} failed, retrying in ${finalDelay}ms:`, error);
        
        await new Promise(resolve => setTimeout(resolve, finalDelay));
      }
    }

    throw new Error('Unexpected end of retry loop');
  }

  /**
   * Reset attempt counter
   */
  reset(): void {
    this.attempt = 0;
  }

  /**
   * Get current attempt number
   */
  getCurrentAttempt(): number {
    return this.attempt;
  }
}

/**
 * Pre-configured circuit breakers for common services
 */
export const circuitBreakers = {
  aiService: new CircuitBreaker('AI_Service', {
    failureThreshold: 3,
    recoveryTimeout: 30000,
    successThreshold: 2
  }),
  
  projectsApi: new CircuitBreaker('Projects_API', {
    failureThreshold: 5,
    recoveryTimeout: 15000,
    successThreshold: 1
  }),
  
  llmService: new CircuitBreaker('LLM_Service', {
    failureThreshold: 2,
    recoveryTimeout: 60000, // LLM services might need longer recovery
    successThreshold: 3
  })
};

/**
 * Get circuit breaker health summary
 */
export function getCircuitBreakerHealth(): Record<string, any> {
  return Object.entries(circuitBreakers).reduce((acc, [name, breaker]) => {
    acc[name] = {
      ...breaker.getStats(),
      status: breaker.getStatus(),
      healthy: breaker.isHealthy()
    };
    return acc;
  }, {} as Record<string, any>);
}