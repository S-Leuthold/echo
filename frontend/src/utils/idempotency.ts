/**
 * Idempotency System - Request Deduplication and Key Management
 * 
 * Provides idempotency key generation, request tracking, and response caching
 * to prevent duplicate operations during retries and network issues.
 * 
 * Part of Phase 6A: Idempotency System
 */

interface IdempotencyKeyOptions {
  includeTimestamp?: boolean;
  timeWindow?: number; // minutes
  includeSession?: boolean;
  includeUser?: boolean;
}

interface CachedResponse<T = any> {
  data: T;
  timestamp: number;
  ttl: number;
  key: string;
  headers?: Record<string, string>;
}

interface PendingRequest<T = any> {
  promise: Promise<T>;
  timestamp: number;
  key: string;
}

/**
 * Generate deterministic idempotency keys for different operation types
 */
export class IdempotencyKeyGenerator {
  private static instance: IdempotencyKeyGenerator;
  private sessionId: string;

  private constructor() {
    this.sessionId = this.getOrCreateSessionId();
  }

  static getInstance(): IdempotencyKeyGenerator {
    if (!IdempotencyKeyGenerator.instance) {
      IdempotencyKeyGenerator.instance = new IdempotencyKeyGenerator();
    }
    return IdempotencyKeyGenerator.instance;
  }

  private getOrCreateSessionId(): string {
    const sessionKey = 'echo_session_id';
    let sessionId = sessionStorage.getItem(sessionKey);
    
    if (!sessionId) {
      sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      sessionStorage.setItem(sessionKey, sessionId);
    }
    
    return sessionId;
  }

  /**
   * Generate key for project creation operations
   */
  generateProjectCreationKey(
    projectData: { name: string; objective?: string; description?: string },
    options: IdempotencyKeyOptions = {}
  ): string {
    const normalized = {
      name: projectData.name.trim().toLowerCase(),
      objective: projectData.objective?.trim() || '',
      description: projectData.description?.trim() || '',
    };

    const baseData = JSON.stringify(normalized, Object.keys(normalized).sort());
    let keyComponents = [`proj-create`, this.hashString(baseData)];

    if (options.includeTimestamp !== false) {
      const timeWindow = options.timeWindow || 5; // 5 minutes default
      const windowStart = Math.floor(Date.now() / (timeWindow * 60 * 1000));
      keyComponents.push(windowStart.toString());
    }

    if (options.includeSession) {
      keyComponents.push(this.sessionId.slice(-8));
    }

    return keyComponents.join('-');
  }

  /**
   * Generate key for AI enhancement operations
   */
  generateAIEnhancementKey(
    projectData: Record<string, any>,
    style: string,
    fields: string[] = [],
    options: IdempotencyKeyOptions = {}
  ): string {
    // Create a deterministic representation of the data for enhancement
    const relevantData = {
      projectName: projectData.projectName || '',
      centralQuestion: projectData.centralQuestion || '',
      whyItMatters: projectData.whyItMatters || '',
      style,
      fields: fields.sort()
    };

    const baseData = JSON.stringify(relevantData, Object.keys(relevantData).sort());
    let keyComponents = [`ai-enhance`, this.hashString(baseData)];

    // For AI operations, we usually want a shorter time window since content might be iterative
    if (options.includeTimestamp !== false) {
      const timeWindow = options.timeWindow || 2; // 2 minutes for AI operations
      const windowStart = Math.floor(Date.now() / (timeWindow * 60 * 1000));
      keyComponents.push(windowStart.toString());
    }

    return keyComponents.join('-');
  }

  /**
   * Generate key for draft save operations
   */
  generateDraftSaveKey(
    draftKey: string,
    data: Record<string, any>,
    source: 'manual' | 'auto' | 'error' = 'manual',
    options: IdempotencyKeyOptions = {}
  ): string {
    // For drafts, we want exact deduplication within a short window
    const relevantData = {
      draftKey,
      source,
      checksum: this.calculateChecksum(data)
    };

    const baseData = JSON.stringify(relevantData);
    let keyComponents = [`draft-save`, this.hashString(baseData)];

    // Very short window for draft saves to avoid losing data
    if (options.includeTimestamp !== false) {
      const timeWindow = options.timeWindow || 1; // 1 minute for drafts
      const windowStart = Math.floor(Date.now() / (timeWindow * 60 * 1000));
      keyComponents.push(windowStart.toString());
    }

    return keyComponents.join('-');
  }

  /**
   * Generate key for workstream operations
   */
  generateWorkstreamKey(
    projectId: string,
    workstreams: Array<{ name: string; objective?: string; category?: string }>,
    options: IdempotencyKeyOptions = {}
  ): string {
    const normalized = workstreams.map(ws => ({
      name: ws.name.trim().toLowerCase(),
      objective: ws.objective?.trim() || '',
      category: ws.category || 'admin'
    })).sort((a, b) => a.name.localeCompare(b.name));

    const baseData = JSON.stringify({ projectId, workstreams: normalized });
    let keyComponents = [`workstream`, this.hashString(baseData)];

    if (options.includeTimestamp !== false) {
      const timeWindow = options.timeWindow || 5; // 5 minutes
      const windowStart = Math.floor(Date.now() / (timeWindow * 60 * 1000));
      keyComponents.push(windowStart.toString());
    }

    return keyComponents.join('-');
  }

  /**
   * Generate key for generic API operations
   */
  generateGenericKey(
    operation: string,
    data: Record<string, any>,
    options: IdempotencyKeyOptions = {}
  ): string {
    const baseData = JSON.stringify(data, Object.keys(data).sort());
    let keyComponents = [operation, this.hashString(baseData)];

    if (options.includeTimestamp !== false) {
      const timeWindow = options.timeWindow || 5;
      const windowStart = Math.floor(Date.now() / (timeWindow * 60 * 1000));
      keyComponents.push(windowStart.toString());
    }

    if (options.includeSession) {
      keyComponents.push(this.sessionId.slice(-8));
    }

    return keyComponents.join('-');
  }

  /**
   * Calculate a simple checksum for data consistency
   */
  private calculateChecksum(data: Record<string, any>): string {
    const relevant = ['projectName', 'centralQuestion', 'whyItMatters', 'workstreams'];
    const checksumData = relevant.reduce((obj, field) => {
      if (data[field] !== undefined) {
        obj[field] = data[field];
      }
      return obj;
    }, {} as Record<string, any>);

    return this.hashString(JSON.stringify(checksumData, Object.keys(checksumData).sort()));
  }

  /**
   * Generate a simple hash string
   */
  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }
}

/**
 * Idempotent Request Manager
 * Handles request deduplication and response caching
 */
export class IdempotentRequestManager {
  private static instance: IdempotentRequestManager;
  private pendingRequests = new Map<string, PendingRequest>();
  private responseCache = new Map<string, CachedResponse>();
  private maxCacheSize = 100;
  private defaultTTL = 60 * 1000; // 1 minute

  private constructor() {
    // Cleanup expired cache entries periodically
    setInterval(() => this.cleanupExpiredEntries(), 30 * 1000); // Every 30 seconds
  }

  static getInstance(): IdempotentRequestManager {
    if (!IdempotentRequestManager.instance) {
      IdempotentRequestManager.instance = new IdempotentRequestManager();
    }
    return IdempotentRequestManager.instance;
  }

  /**
   * Execute a request with idempotency guarantees
   */
  async executeWithIdempotency<T>(
    key: string,
    requestFn: () => Promise<T>,
    options: {
      cacheTTL?: number;
      bypassCache?: boolean;
      onCacheHit?: (data: T) => void;
      onRequestStart?: () => void;
      onRequestComplete?: (data: T) => void;
    } = {}
  ): Promise<T> {
    const {
      cacheTTL = this.defaultTTL,
      bypassCache = false,
      onCacheHit,
      onRequestStart,
      onRequestComplete
    } = options;

    // Check if request is already in flight
    const pendingRequest = this.pendingRequests.get(key);
    if (pendingRequest) {
      console.log(`Request ${key} already in flight, waiting...`);
      return pendingRequest.promise;
    }

    // Check cache for recent successful response
    if (!bypassCache) {
      const cached = this.responseCache.get(key);
      if (cached && !this.isCacheExpired(cached)) {
        console.log(`Using cached response for ${key}`);
        onCacheHit?.(cached.data);
        return cached.data;
      }
    }

    // Execute request with tracking
    const promise = this.executeRequest(key, requestFn, cacheTTL, {
      onRequestStart,
      onRequestComplete
    });
    
    this.pendingRequests.set(key, {
      promise,
      timestamp: Date.now(),
      key
    });

    try {
      const result = await promise;
      return result;
    } finally {
      this.pendingRequests.delete(key);
    }
  }

  /**
   * Execute the actual request and handle caching
   */
  private async executeRequest<T>(
    key: string,
    requestFn: () => Promise<T>,
    ttl: number,
    callbacks: {
      onRequestStart?: () => void;
      onRequestComplete?: (data: T) => void;
    }
  ): Promise<T> {
    callbacks.onRequestStart?.();

    try {
      const result = await requestFn();
      
      // Cache successful response
      this.cacheResponse(key, result, ttl);
      
      callbacks.onRequestComplete?.(result);
      return result;
    } catch (error) {
      // Don't cache errors, but log them
      console.error(`Request ${key} failed:`, error);
      throw error;
    }
  }

  /**
   * Cache a successful response
   */
  private cacheResponse<T>(key: string, data: T, ttl: number): void {
    // Manage cache size
    if (this.responseCache.size >= this.maxCacheSize) {
      this.evictOldestEntries();
    }

    this.responseCache.set(key, {
      data,
      timestamp: Date.now(),
      ttl,
      key
    });
  }

  /**
   * Check if cached response is expired
   */
  private isCacheExpired(cached: CachedResponse): boolean {
    return Date.now() - cached.timestamp > cached.ttl;
  }

  /**
   * Clean up expired cache entries
   */
  private cleanupExpiredEntries(): void {
    const now = Date.now();
    for (const [key, cached] of this.responseCache.entries()) {
      if (now - cached.timestamp > cached.ttl) {
        this.responseCache.delete(key);
      }
    }
  }

  /**
   * Evict oldest cache entries when cache is full
   */
  private evictOldestEntries(): void {
    const entries = Array.from(this.responseCache.entries())
      .sort((a, b) => a[1].timestamp - b[1].timestamp);
    
    // Remove oldest 20% of entries
    const toRemove = Math.ceil(entries.length * 0.2);
    for (let i = 0; i < toRemove; i++) {
      this.responseCache.delete(entries[i][0]);
    }
  }

  /**
   * Manually invalidate cache entries
   */
  invalidateCache(keyPattern?: string): void {
    if (!keyPattern) {
      this.responseCache.clear();
      return;
    }

    const regex = new RegExp(keyPattern);
    for (const key of this.responseCache.keys()) {
      if (regex.test(key)) {
        this.responseCache.delete(key);
      }
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    const now = Date.now();
    const expired = Array.from(this.responseCache.values())
      .filter(cached => now - cached.timestamp > cached.ttl).length;

    return {
      totalEntries: this.responseCache.size,
      expiredEntries: expired,
      pendingRequests: this.pendingRequests.size,
      cacheHitRate: this.getCacheHitRate()
    };
  }

  /**
   * Calculate cache hit rate (simplified)
   */
  private getCacheHitRate(): number {
    // This would need to be tracked over time in a real implementation
    return 0; // Placeholder
  }
}

// Export singleton instances for easy use
export const idempotencyKeyGenerator = IdempotencyKeyGenerator.getInstance();
export const idempotentRequestManager = IdempotentRequestManager.getInstance();

// Helper functions for common operations
export const generateProjectCreationKey = (projectData: any, options?: IdempotencyKeyOptions) =>
  idempotencyKeyGenerator.generateProjectCreationKey(projectData, options);

export const generateAIEnhancementKey = (projectData: any, style: string, fields?: string[], options?: IdempotencyKeyOptions) =>
  idempotencyKeyGenerator.generateAIEnhancementKey(projectData, style, fields, options);

export const generateDraftSaveKey = (draftKey: string, data: any, source?: 'manual' | 'auto' | 'error', options?: IdempotencyKeyOptions) =>
  idempotencyKeyGenerator.generateDraftSaveKey(draftKey, data, source, options);

export const executeWithIdempotency = <T>(key: string, requestFn: () => Promise<T>, options?: any) =>
  idempotentRequestManager.executeWithIdempotency(key, requestFn, options);