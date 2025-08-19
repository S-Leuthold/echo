/**
 * Draft Manager - Comprehensive Draft Management System
 * 
 * Provides versioned draft storage, automatic conflict resolution,
 * compression for large drafts, and cleanup utilities.
 * 
 * Part of Phase 4A improvement plan for enhanced draft management.
 */

export interface DraftVersion {
  id: string;
  timestamp: Date;
  data: Record<string, any>;
  version: number;
  checksum: string;
  source: 'manual' | 'auto' | 'error';
  metadata: {
    userAgent: string;
    url: string;
    sessionId: string;
    lastModifiedField?: string;
  };
}

export interface DraftManagerConfig {
  maxVersions: number;
  compressionThreshold: number; // bytes
  autoSaveInterval: number; // milliseconds
  retentionPeriod: number; // milliseconds
  checksumFields: string[]; // fields to include in checksum
}

export interface DraftConflictResolution {
  resolution: 'merge' | 'replace' | 'keep_current' | 'manual';
  mergedData?: Record<string, any>;
  conflicts?: Array<{
    field: string;
    currentValue: any;
    draftValue: any;
    suggested: any;
  }>;
}

export interface DraftStats {
  totalDrafts: number;
  totalVersions: number;
  oldestDraft: Date | null;
  newestDraft: Date | null;
  totalSize: number; // bytes
  compressedCount: number;
}

const DEFAULT_CONFIG: DraftManagerConfig = {
  maxVersions: 10,
  compressionThreshold: 50 * 1024, // 50KB
  autoSaveInterval: 30 * 1000, // 30 seconds
  retentionPeriod: 7 * 24 * 60 * 60 * 1000, // 7 days
  checksumFields: ['projectName', 'centralQuestion', 'whyItMatters', 'workstreams'],
};

class DraftManager {
  private config: DraftManagerConfig;
  private keyPrefix: string = 'echo_draft_';
  private metaKey: string = 'echo_draft_meta';

  constructor(config: Partial<DraftManagerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Generate a checksum for draft data to detect changes
   */
  private generateChecksum(data: Record<string, any>): string {
    const relevantData = this.config.checksumFields.reduce((obj, field) => {
      if (data[field] !== undefined) {
        obj[field] = data[field];
      }
      return obj;
    }, {} as Record<string, any>);

    const jsonString = JSON.stringify(relevantData, Object.keys(relevantData).sort());
    
    // Simple hash function (for production, consider using crypto.subtle)
    let hash = 0;
    for (let i = 0; i < jsonString.length; i++) {
      const char = jsonString.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  }

  /**
   * Compress data if it exceeds the threshold
   */
  private compressData(data: any): string {
    const jsonString = JSON.stringify(data);
    
    if (jsonString.length > this.config.compressionThreshold) {
      // Simple compression using LZ-style approach (for production, consider using a proper compression library)
      try {
        return btoa(jsonString); // Base64 encoding as basic compression
      } catch (error) {
        console.warn('Failed to compress draft data:', error);
        return jsonString;
      }
    }
    
    return jsonString;
  }

  /**
   * Decompress data
   */
  private decompressData(compressedData: string): any {
    try {
      // Try to decode base64 first
      const decoded = atob(compressedData);
      return JSON.parse(decoded);
    } catch (error) {
      // If base64 decoding fails, assume it's uncompressed JSON
      try {
        return JSON.parse(compressedData);
      } catch (parseError) {
        console.error('Failed to decompress draft data:', parseError);
        throw new Error('Invalid draft data format');
      }
    }
  }

  /**
   * Generate a unique session ID
   */
  private getSessionId(): string {
    const sessionKey = 'echo_session_id';
    let sessionId = sessionStorage.getItem(sessionKey);
    
    if (!sessionId) {
      sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      sessionStorage.setItem(sessionKey, sessionId);
    }
    
    return sessionId;
  }

  /**
   * Get all draft versions for a specific draft key
   */
  private getDraftVersions(draftKey: string): DraftVersion[] {
    try {
      const versionsKey = `${this.keyPrefix}versions_${draftKey}`;
      const versionsData = localStorage.getItem(versionsKey);
      
      if (!versionsData) return [];
      
      const versions = JSON.parse(versionsData) as DraftVersion[];
      return versions.map(version => ({
        ...version,
        timestamp: new Date(version.timestamp),
        data: this.decompressData(version.data as any),
      }));
    } catch (error) {
      console.error('Failed to load draft versions:', error);
      return [];
    }
  }

  /**
   * Save draft versions
   */
  private saveDraftVersions(draftKey: string, versions: DraftVersion[]): void {
    try {
      const versionsKey = `${this.keyPrefix}versions_${draftKey}`;
      const compressedVersions = versions.map(version => ({
        ...version,
        data: this.compressData(version.data),
      }));
      
      localStorage.setItem(versionsKey, JSON.stringify(compressedVersions));
    } catch (error) {
      console.error('Failed to save draft versions:', error);
      throw new Error('Failed to save draft versions');
    }
  }

  /**
   * Save a draft with versioning support
   */
  saveDraft(
    draftKey: string, 
    data: Record<string, any>, 
    source: DraftVersion['source'] = 'manual'
  ): string {
    try {
      const versions = this.getDraftVersions(draftKey);
      const checksum = this.generateChecksum(data);
      
      // Check if data has actually changed
      const latestVersion = versions[versions.length - 1];
      if (latestVersion && latestVersion.checksum === checksum) {
        return latestVersion.id; // No changes, return existing version ID
      }

      const versionId = `${draftKey}_v${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      const newVersion: DraftVersion = {
        id: versionId,
        timestamp: new Date(),
        data,
        version: versions.length + 1,
        checksum,
        source,
        metadata: {
          userAgent: navigator.userAgent,
          url: window.location.href,
          sessionId: this.getSessionId(),
        },
      };

      // Add new version
      versions.push(newVersion);

      // Limit versions to maxVersions
      if (versions.length > this.config.maxVersions) {
        versions.splice(0, versions.length - this.config.maxVersions);
      }

      // Save versions
      this.saveDraftVersions(draftKey, versions);

      // Update metadata
      this.updateDraftMetadata(draftKey, newVersion);

      return versionId;
    } catch (error) {
      console.error('Failed to save draft:', error);
      throw new Error('Failed to save draft');
    }
  }

  /**
   * Update draft metadata for quick lookups
   */
  private updateDraftMetadata(draftKey: string, version: DraftVersion): void {
    try {
      const meta = this.getDraftMetadata();
      meta[draftKey] = {
        latestVersion: version.id,
        latestTimestamp: version.timestamp,
        totalVersions: this.getDraftVersions(draftKey).length,
      };
      
      localStorage.setItem(this.metaKey, JSON.stringify(meta));
    } catch (error) {
      console.error('Failed to update draft metadata:', error);
    }
  }

  /**
   * Get draft metadata
   */
  private getDraftMetadata(): Record<string, any> {
    try {
      const metaData = localStorage.getItem(this.metaKey);
      return metaData ? JSON.parse(metaData) : {};
    } catch (error) {
      console.error('Failed to load draft metadata:', error);
      return {};
    }
  }

  /**
   * Load the latest draft for a key
   */
  loadLatestDraft(draftKey: string): DraftVersion | null {
    const versions = this.getDraftVersions(draftKey);
    return versions.length > 0 ? versions[versions.length - 1] : null;
  }

  /**
   * Load a specific draft version
   */
  loadDraftVersion(draftKey: string, versionId: string): DraftVersion | null {
    const versions = this.getDraftVersions(draftKey);
    return versions.find(v => v.id === versionId) || null;
  }

  /**
   * Get all versions for a draft
   */
  getDraftHistory(draftKey: string): DraftVersion[] {
    return this.getDraftVersions(draftKey);
  }

  /**
   * Compare two draft versions and suggest merge resolution
   */
  compareVersions(
    current: Record<string, any>,
    draft: DraftVersion
  ): DraftConflictResolution {
    const conflicts: DraftConflictResolution['conflicts'] = [];
    const mergedData = { ...current };

    // Compare each field
    for (const field of this.config.checksumFields) {
      const currentValue = current[field];
      const draftValue = draft.data[field];

      if (JSON.stringify(currentValue) !== JSON.stringify(draftValue)) {
        // Determine suggested value
        let suggested = draftValue;
        
        // If draft is newer and has content, prefer draft
        if (draftValue && (!currentValue || draftValue.length > currentValue.length)) {
          suggested = draftValue;
        } else if (currentValue) {
          suggested = currentValue;
        }

        conflicts.push({
          field,
          currentValue,
          draftValue,
          suggested,
        });

        mergedData[field] = suggested;
      }
    }

    const resolution: DraftConflictResolution['resolution'] = 
      conflicts.length === 0 ? 'keep_current' :
      conflicts.length === 1 ? 'merge' :
      'manual';

    return {
      resolution,
      mergedData: resolution === 'merge' ? mergedData : undefined,
      conflicts: conflicts.length > 0 ? conflicts : undefined,
    };
  }

  /**
   * List all available drafts
   */
  listDrafts(): Array<{ key: string; latestVersion: DraftVersion; totalVersions: number }> {
    const meta = this.getDraftMetadata();
    
    return Object.keys(meta).map(draftKey => {
      const latest = this.loadLatestDraft(draftKey);
      const versions = this.getDraftVersions(draftKey);
      
      return {
        key: draftKey,
        latestVersion: latest!,
        totalVersions: versions.length,
      };
    }).filter(draft => draft.latestVersion); // Filter out drafts that failed to load
  }

  /**
   * Delete a specific draft version
   */
  deleteDraftVersion(draftKey: string, versionId: string): boolean {
    try {
      const versions = this.getDraftVersions(draftKey);
      const filteredVersions = versions.filter(v => v.id !== versionId);
      
      if (filteredVersions.length === versions.length) {
        return false; // Version not found
      }

      if (filteredVersions.length === 0) {
        // Delete entire draft if no versions left
        return this.deleteDraft(draftKey);
      }

      this.saveDraftVersions(draftKey, filteredVersions);
      this.updateDraftMetadata(draftKey, filteredVersions[filteredVersions.length - 1]);
      
      return true;
    } catch (error) {
      console.error('Failed to delete draft version:', error);
      return false;
    }
  }

  /**
   * Delete entire draft with all versions
   */
  deleteDraft(draftKey: string): boolean {
    try {
      const versionsKey = `${this.keyPrefix}versions_${draftKey}`;
      localStorage.removeItem(versionsKey);
      
      // Update metadata
      const meta = this.getDraftMetadata();
      delete meta[draftKey];
      localStorage.setItem(this.metaKey, JSON.stringify(meta));
      
      return true;
    } catch (error) {
      console.error('Failed to delete draft:', error);
      return false;
    }
  }

  /**
   * Clean up old drafts based on retention period
   */
  cleanup(): DraftStats {
    const cutoffDate = new Date(Date.now() - this.config.retentionPeriod);
    const drafts = this.listDrafts();
    let deletedDrafts = 0;
    let deletedVersions = 0;

    drafts.forEach(({ key, latestVersion }) => {
      if (latestVersion.timestamp < cutoffDate) {
        if (this.deleteDraft(key)) {
          deletedDrafts++;
        }
      } else {
        // Clean up old versions within the draft
        const versions = this.getDraftVersions(key);
        const recentVersions = versions.filter(v => v.timestamp >= cutoffDate);
        
        if (recentVersions.length !== versions.length) {
          deletedVersions += versions.length - recentVersions.length;
          this.saveDraftVersions(key, recentVersions);
          
          if (recentVersions.length > 0) {
            this.updateDraftMetadata(key, recentVersions[recentVersions.length - 1]);
          }
        }
      }
    });

    return this.getStats();
  }

  /**
   * Get draft statistics
   */
  getStats(): DraftStats {
    const drafts = this.listDrafts();
    let totalVersions = 0;
    let totalSize = 0;
    let compressedCount = 0;
    let oldestDraft: Date | null = null;
    let newestDraft: Date | null = null;

    drafts.forEach(({ key, latestVersion }) => {
      const versions = this.getDraftVersions(key);
      totalVersions += versions.length;
      
      versions.forEach(version => {
        const size = JSON.stringify(version).length;
        totalSize += size;
        
        if (size > this.config.compressionThreshold) {
          compressedCount++;
        }
        
        if (!oldestDraft || version.timestamp < oldestDraft) {
          oldestDraft = version.timestamp;
        }
        
        if (!newestDraft || version.timestamp > newestDraft) {
          newestDraft = version.timestamp;
        }
      });
    });

    return {
      totalDrafts: drafts.length,
      totalVersions,
      oldestDraft,
      newestDraft,
      totalSize,
      compressedCount,
    };
  }

  /**
   * Export all drafts as JSON
   */
  exportDrafts(): string {
    const drafts = this.listDrafts();
    const exportData = {
      exportedAt: new Date().toISOString(),
      config: this.config,
      drafts: drafts.map(({ key }) => ({
        key,
        versions: this.getDraftVersions(key),
      })),
    };

    return JSON.stringify(exportData, null, 2);
  }

  /**
   * Import drafts from JSON
   */
  importDrafts(jsonData: string): { success: number; errors: number } {
    let success = 0;
    let errors = 0;

    try {
      const importData = JSON.parse(jsonData);
      
      if (!importData.drafts || !Array.isArray(importData.drafts)) {
        throw new Error('Invalid import format');
      }

      importData.drafts.forEach((draftData: any) => {
        try {
          const { key, versions } = draftData;
          
          if (!key || !Array.isArray(versions)) {
            throw new Error('Invalid draft data');
          }

          this.saveDraftVersions(key, versions.map(v => ({
            ...v,
            timestamp: new Date(v.timestamp),
          })));

          if (versions.length > 0) {
            this.updateDraftMetadata(key, versions[versions.length - 1]);
          }

          success++;
        } catch (error) {
          console.error('Failed to import draft:', error);
          errors++;
        }
      });
    } catch (error) {
      console.error('Failed to parse import data:', error);
      errors++;
    }

    return { success, errors };
  }
}

// Export singleton instance
export const draftManager = new DraftManager();

// Export for custom configurations
export { DraftManager };