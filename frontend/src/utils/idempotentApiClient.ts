/**
 * Idempotent API Client - Request Deduplication Layer
 * 
 * Provides a high-level API client that integrates idempotency with
 * our existing circuit breaker and retry logic.
 * 
 * Part of Phase 6A: Idempotency System
 */

import { 
  idempotencyKeyGenerator, 
  idempotentRequestManager,
  type IdempotencyKeyOptions 
} from './idempotency';

interface ApiRequestConfig {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  data?: any;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  cacheTTL?: number;
  bypassCache?: boolean;
}

interface IdempotentApiResponse<T = any> {
  data: T;
  isFromCache: boolean;
  idempotencyKey: string;
  timestamp: number;
}

/**
 * Enhanced API client with built-in idempotency support
 */
export class IdempotentApiClient {
  private baseUrl: string;
  private defaultHeaders: Record<string, string>;

  constructor(baseUrl: string = 'http://localhost:8000', defaultHeaders: Record<string, string> = {}) {
    this.baseUrl = baseUrl;
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      ...defaultHeaders
    };
  }

  /**
   * Create a new project with automatic deduplication
   */
  async createProject(
    projectData: {
      name: string;
      objective?: string;
      description?: string;
      workstreams?: Array<{ name: string; category?: string; description?: string }>;
    },
    options: {
      idempotencyOptions?: IdempotencyKeyOptions;
      cacheTTL?: number;
    } = {}
  ): Promise<IdempotentApiResponse> {
    const { idempotencyOptions = {}, cacheTTL = 5 * 60 * 1000 } = options;

    // Generate idempotency key for project creation
    const idempotencyKey = idempotencyKeyGenerator.generateProjectCreationKey(
      projectData,
      { includeTimestamp: true, timeWindow: 5, ...idempotencyOptions }
    );

    return this.executeIdempotentRequest({
      method: 'POST',
      url: '/v2/projects',
      data: projectData,
      idempotencyKey,
      cacheTTL
    });
  }

  /**
   * Update a project with conflict prevention
   */
  async updateProject(
    projectId: string,
    updates: Record<string, any>,
    options: {
      idempotencyOptions?: IdempotencyKeyOptions;
      cacheTTL?: number;
    } = {}
  ): Promise<IdempotentApiResponse> {
    const { idempotencyOptions = {}, cacheTTL = 2 * 60 * 1000 } = options;

    // Generate idempotency key for updates
    const idempotencyKey = idempotencyKeyGenerator.generateGenericKey(
      `update-project-${projectId}`,
      updates,
      { includeTimestamp: true, timeWindow: 2, ...idempotencyOptions }
    );

    return this.executeIdempotentRequest({
      method: 'PATCH',
      url: `/v2/projects/${projectId}`,
      data: updates,
      idempotencyKey,
      cacheTTL
    });
  }

  /**
   * AI enhancement with deduplication for identical requests
   */
  async enhanceProject(
    projectData: Record<string, any>,
    style: string,
    fields: string[] = [],
    options: {
      idempotencyOptions?: IdempotencyKeyOptions;
      cacheTTL?: number;
    } = {}
  ): Promise<IdempotentApiResponse> {
    const { idempotencyOptions = {}, cacheTTL = 10 * 60 * 1000 } = options;

    // Generate idempotency key for AI enhancement
    const idempotencyKey = idempotencyKeyGenerator.generateAIEnhancementKey(
      projectData,
      style,
      fields,
      { includeTimestamp: true, timeWindow: 2, ...idempotencyOptions }
    );

    return this.executeIdempotentRequest({
      method: 'POST',
      url: '/ai/enhance',
      data: {
        projectData,
        style,
        fields
      },
      idempotencyKey,
      cacheTTL
    });
  }

  /**
   * Save draft with precise deduplication
   */
  async saveDraft(
    draftKey: string,
    data: Record<string, any>,
    source: 'manual' | 'auto' | 'error' = 'manual',
    options: {
      idempotencyOptions?: IdempotencyKeyOptions;
      cacheTTL?: number;
    } = {}
  ): Promise<IdempotentApiResponse> {
    const { idempotencyOptions = {}, cacheTTL = 30 * 1000 } = options;

    // Generate idempotency key for draft saves
    const idempotencyKey = idempotencyKeyGenerator.generateDraftSaveKey(
      draftKey,
      data,
      source,
      { includeTimestamp: true, timeWindow: 1, ...idempotencyOptions }
    );

    return this.executeIdempotentRequest({
      method: 'POST',
      url: '/drafts/save',
      data: {
        draftKey,
        data,
        source
      },
      idempotencyKey,
      cacheTTL
    });
  }

  /**
   * Create or update workstreams with deduplication
   */
  async saveWorkstreams(
    projectId: string,
    workstreams: Array<{ name: string; objective?: string; category?: string }>,
    options: {
      idempotencyOptions?: IdempotencyKeyOptions;
      cacheTTL?: number;
    } = {}
  ): Promise<IdempotentApiResponse> {
    const { idempotencyOptions = {}, cacheTTL = 5 * 60 * 1000 } = options;

    // Generate idempotency key for workstream operations
    const idempotencyKey = idempotencyKeyGenerator.generateWorkstreamKey(
      projectId,
      workstreams,
      { includeTimestamp: true, timeWindow: 5, ...idempotencyOptions }
    );

    return this.executeIdempotentRequest({
      method: 'POST',
      url: `/v2/projects/${projectId}/workstreams`,
      data: { workstreams },
      idempotencyKey,
      cacheTTL
    });
  }

  /**
   * Generic idempotent request method
   */
  async request<T = any>(
    config: ApiRequestConfig & {
      idempotencyKeyType?: 'auto' | 'manual';
      idempotencyData?: Record<string, any>;
    }
  ): Promise<IdempotentApiResponse<T>> {
    let { idempotencyKey } = config;

    // Auto-generate idempotency key if needed
    if (!idempotencyKey && config.idempotencyKeyType === 'auto') {
      const operation = `${config.method.toLowerCase()}-${config.url.replace(/[^a-zA-Z0-9]/g, '-')}`;
      idempotencyKey = idempotencyKeyGenerator.generateGenericKey(
        operation,
        { ...config.data, ...config.idempotencyData },
        { includeTimestamp: true }
      );
    }

    return this.executeIdempotentRequest({ ...config, idempotencyKey });
  }

  /**
   * Execute request with full idempotency support
   */
  private async executeIdempotentRequest<T = any>(
    config: ApiRequestConfig
  ): Promise<IdempotentApiResponse<T>> {
    const { method, url, data, headers = {}, idempotencyKey, cacheTTL, bypassCache } = config;

    if (!idempotencyKey) {
      throw new Error('Idempotency key is required for idempotent requests');
    }

    const fullUrl = url.startsWith('http') ? url : `${this.baseUrl}${url}`;
    const requestHeaders = {
      ...this.defaultHeaders,
      ...headers,
      'Idempotency-Key': idempotencyKey,
      'X-Request-ID': this.generateRequestId()
    };

    let isFromCache = false;

    const result = await idempotentRequestManager.executeWithIdempotency(
      idempotencyKey,
      async () => {
        const response = await fetch(fullUrl, {
          method,
          headers: requestHeaders,
          body: data ? JSON.stringify(data) : undefined,
        });

        // Check if response indicates it was replayed from server cache
        const wasReplayed = response.headers.get('X-Idempotent-Replay') === 'true';
        if (wasReplayed) {
          console.log(`Server replayed cached response for ${idempotencyKey}`);
        }

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`HTTP ${response.status}: ${errorText}`);
        }

        const responseData = await response.json();
        return {
          data: responseData,
          status: response.status,
          headers: Object.fromEntries(response.headers.entries()),
          wasReplayed
        };
      },
      {
        cacheTTL,
        bypassCache,
        onCacheHit: () => {
          isFromCache = true;
          console.log(`Using client-side cached response for ${idempotencyKey}`);
        }
      }
    );

    return {
      data: result.data,
      isFromCache,
      idempotencyKey,
      timestamp: Date.now()
    };
  }

  /**
   * Generate unique request ID for tracing
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Invalidate cached responses for specific patterns
   */
  invalidateCache(pattern?: string): void {
    idempotentRequestManager.invalidateCache(pattern);
  }

  /**
   * Get cache and request statistics
   */
  getStats() {
    return idempotentRequestManager.getCacheStats();
  }
}

// Create and export default instance
export const idempotentApiClient = new IdempotentApiClient();

// Export convenience functions that match existing API patterns
export const api = {
  projects: {
    create: (data: any, options?: any) => 
      idempotentApiClient.createProject(data, options),
    
    update: (id: string, data: any, options?: any) => 
      idempotentApiClient.updateProject(id, data, options),
    
    enhance: (projectData: any, style: string, fields?: string[], options?: any) =>
      idempotentApiClient.enhanceProject(projectData, style, fields, options),
    
    saveWorkstreams: (projectId: string, workstreams: any[], options?: any) =>
      idempotentApiClient.saveWorkstreams(projectId, workstreams, options)
  },
  
  drafts: {
    save: (draftKey: string, data: any, source?: 'manual' | 'auto' | 'error', options?: any) =>
      idempotentApiClient.saveDraft(draftKey, data, source, options)
  }
};

// Integration with existing hooks and components
export const useIdempotentApi = () => {
  const createProject = async (projectData: any, options?: any) => {
    try {
      const response = await api.projects.create(projectData, options);
      console.log(`Project creation ${response.isFromCache ? 'cache hit' : 'new request'}`);
      return response.data;
    } catch (error) {
      console.error('Failed to create project:', error);
      throw error;
    }
  };

  const enhanceProject = async (projectData: any, style: string, fields?: string[], options?: any) => {
    try {
      const response = await api.projects.enhance(projectData, style, fields, options);
      console.log(`AI enhancement ${response.isFromCache ? 'cache hit' : 'new request'}`);
      return response.data;
    } catch (error) {
      console.error('Failed to enhance project:', error);
      throw error;
    }
  };

  const saveDraft = async (draftKey: string, data: any, source?: 'manual' | 'auto' | 'error', options?: any) => {
    try {
      const response = await api.drafts.save(draftKey, data, source, options);
      console.log(`Draft save ${response.isFromCache ? 'cache hit' : 'new request'}`);
      return response.data;
    } catch (error) {
      console.error('Failed to save draft:', error);
      throw error;
    }
  };

  return {
    createProject,
    enhanceProject,
    saveDraft,
    invalidateCache: idempotentApiClient.invalidateCache.bind(idempotentApiClient),
    getStats: idempotentApiClient.getStats.bind(idempotentApiClient)
  };
};