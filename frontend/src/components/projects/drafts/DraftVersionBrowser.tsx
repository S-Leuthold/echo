/**
 * DraftVersionBrowser - Timeline-based Version Explorer
 * 
 * Provides a timeline view of draft versions with lazy loading,
 * version details, and selection capabilities.
 * 
 * Part of Phase 4B: Draft UI Components
 */

import React, { useState, useCallback, useMemo } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { 
  Clock, User, Save, AlertCircle, FileText, 
  ChevronDown, ChevronRight, MoreHorizontal,
  History, Download, Trash2
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { type DraftVersion } from '@/utils/draftManager';

interface DraftVersionBrowserProps {
  versions: DraftVersion[];
  selectedVersionId?: string;
  onVersionSelect: (version: DraftVersion) => void;
  onVersionDelete?: (versionId: string) => void;
  onVersionExport?: (version: DraftVersion) => void;
  onVersionCompare?: (versionA: DraftVersion, versionB: DraftVersion) => void;
  isLoading?: boolean;
  maxHeight?: string;
  showActions?: boolean;
}

interface VersionGroup {
  date: string;
  versions: DraftVersion[];
}

const SOURCE_COLORS = {
  manual: 'bg-blue-100 text-blue-800',
  auto: 'bg-green-100 text-green-800',
  error: 'bg-red-100 text-red-800'
} as const;

const SOURCE_LABELS = {
  manual: 'Manual Save',
  auto: 'Auto Save',
  error: 'Error Recovery'
} as const;

export const DraftVersionBrowser: React.FC<DraftVersionBrowserProps> = ({
  versions,
  selectedVersionId,
  onVersionSelect,
  onVersionDelete,
  onVersionExport,
  onVersionCompare,
  isLoading = false,
  maxHeight = '400px',
  showActions = true
}) => {
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(['today']));
  const [selectedForComparison, setSelectedForComparison] = useState<Set<string>>(new Set());

  // Group versions by date
  const versionGroups = useMemo((): VersionGroup[] => {
    const groups = new Map<string, DraftVersion[]>();
    
    versions.forEach(version => {
      const date = version.timestamp.toDateString();
      const today = new Date().toDateString();
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toDateString();
      
      let groupKey: string;
      if (date === today) {
        groupKey = 'today';
      } else if (date === yesterday) {
        groupKey = 'yesterday';
      } else {
        groupKey = date;
      }
      
      if (!groups.has(groupKey)) {
        groups.set(groupKey, []);
      }
      groups.get(groupKey)!.push(version);
    });
    
    // Sort groups by recency and versions within groups by timestamp
    return Array.from(groups.entries())
      .map(([date, versions]) => ({
        date,
        versions: versions.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      }))
      .sort((a, b) => {
        // Sort order: today, yesterday, then by date descending
        if (a.date === 'today') return -1;
        if (b.date === 'today') return 1;
        if (a.date === 'yesterday') return -1;
        if (b.date === 'yesterday') return 1;
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      });
  }, [versions]);

  const toggleGroupExpansion = useCallback((groupDate: string) => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(groupDate)) {
        newSet.delete(groupDate);
      } else {
        newSet.add(groupDate);
      }
      return newSet;
    });
  }, []);

  const toggleVersionForComparison = useCallback((versionId: string) => {
    setSelectedForComparison(prev => {
      const newSet = new Set(prev);
      if (newSet.has(versionId)) {
        newSet.delete(versionId);
      } else {
        // Limit to 2 versions for comparison
        if (newSet.size >= 2) {
          const firstItem = Array.from(newSet)[0];
          newSet.delete(firstItem);
        }
        newSet.add(versionId);
      }
      return newSet;
    });
  }, []);

  const handleCompareSelected = useCallback(() => {
    if (selectedForComparison.size === 2 && onVersionCompare) {
      const [versionAId, versionBId] = Array.from(selectedForComparison);
      const versionA = versions.find(v => v.id === versionAId);
      const versionB = versions.find(v => v.id === versionBId);
      
      if (versionA && versionB) {
        onVersionCompare(versionA, versionB);
        setSelectedForComparison(new Set());
      }
    }
  }, [selectedForComparison, versions, onVersionCompare]);

  const formatGroupTitle = (groupDate: string): string => {
    switch (groupDate) {
      case 'today':
        return 'Today';
      case 'yesterday':
        return 'Yesterday';
      default:
        return new Date(groupDate).toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center space-x-2">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
            <span className="text-muted-foreground">Loading draft versions...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (versions.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center space-y-3">
            <History className="w-12 h-12 text-muted-foreground/50 mx-auto" />
            <div>
              <h3 className="font-medium text-foreground">No Draft Versions</h3>
              <p className="text-sm text-muted-foreground">
                Draft versions will appear here as you save your work
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <History className="w-5 h-5 text-primary" />
            <h3 className="font-semibold">Draft Versions</h3>
            <Badge variant="secondary" className="text-xs">
              {versions.length} {versions.length === 1 ? 'version' : 'versions'}
            </Badge>
          </div>
          
          {showActions && selectedForComparison.size === 2 && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleCompareSelected}
              className="text-xs"
            >
              Compare Selected
            </Button>
          )}
        </div>
      </CardHeader>
      
      <CardContent className="p-0">
        <ScrollArea style={{ maxHeight }}>
          <div className="space-y-1 px-4 pb-4">
            {versionGroups.map(group => {
              const isExpanded = expandedGroups.has(group.date);
              
              return (
                <div key={group.date} className="space-y-1">
                  {/* Group Header */}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleGroupExpansion(group.date)}
                    className="w-full justify-start text-sm font-medium text-muted-foreground hover:text-foreground p-2"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 mr-2" />
                    ) : (
                      <ChevronRight className="w-4 h-4 mr-2" />
                    )}
                    {formatGroupTitle(group.date)}
                    <Badge variant="outline" className="ml-auto text-xs">
                      {group.versions.length}
                    </Badge>
                  </Button>
                  
                  {/* Group Versions */}
                  {isExpanded && (
                    <div className="ml-4 space-y-1">
                      {group.versions.map((version, index) => {
                        const isSelected = selectedVersionId === version.id;
                        const isSelectedForComparison = selectedForComparison.has(version.id);
                        
                        return (
                          <div
                            key={version.id}
                            className={`
                              relative group border rounded-md p-3 cursor-pointer transition-all
                              ${isSelected 
                                ? 'border-primary bg-primary/5 shadow-sm' 
                                : 'border-border hover:border-primary/50 hover:bg-muted/30'
                              }
                              ${isSelectedForComparison 
                                ? 'ring-2 ring-blue-200' 
                                : ''
                              }
                            `}
                            onClick={() => onVersionSelect(version)}
                          >
                            {/* Timeline connector */}
                            {index < group.versions.length - 1 && (
                              <div className="absolute left-1 top-12 w-0.5 h-8 bg-border"></div>
                            )}
                            
                            <div className="flex items-start justify-between">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center space-x-2 mb-2">
                                  <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0"></div>
                                  <span className="font-medium text-sm">
                                    Version {version.version}
                                  </span>
                                  <Badge
                                    variant="secondary"
                                    className={`text-xs ${SOURCE_COLORS[version.source]}`}
                                  >
                                    {SOURCE_LABELS[version.source]}
                                  </Badge>
                                </div>
                                
                                <div className="space-y-1 text-xs text-muted-foreground">
                                  <div className="flex items-center space-x-1">
                                    <Clock className="w-3 h-3" />
                                    <span>
                                      {formatDistanceToNow(version.timestamp, { addSuffix: true })}
                                    </span>
                                  </div>
                                  
                                  {version.metadata.sessionId && (
                                    <div className="flex items-center space-x-1">
                                      <User className="w-3 h-3" />
                                      <span className="truncate">
                                        Session {version.metadata.sessionId.slice(-8)}
                                      </span>
                                    </div>
                                  )}
                                  
                                  <div className="flex items-center space-x-1">
                                    <FileText className="w-3 h-3" />
                                    <span>
                                      {Object.keys(version.data).length} fields
                                    </span>
                                  </div>
                                </div>
                              </div>
                              
                              {/* Actions */}
                              {showActions && (
                                <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  {onVersionCompare && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleVersionForComparison(version.id);
                                      }}
                                      className={`h-6 w-6 p-0 ${
                                        isSelectedForComparison ? 'bg-blue-100' : ''
                                      }`}
                                      title="Select for comparison"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isSelectedForComparison}
                                        onChange={() => {}}
                                        className="w-3 h-3"
                                      />
                                    </Button>
                                  )}
                                  
                                  {onVersionExport && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onVersionExport(version);
                                      }}
                                      className="h-6 w-6 p-0"
                                      title="Export version"
                                    >
                                      <Download className="w-3 h-3" />
                                    </Button>
                                  )}
                                  
                                  {onVersionDelete && version.source !== 'error' && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onVersionDelete(version.id);
                                      }}
                                      className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                                      title="Delete version"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </Button>
                                  )}
                                </div>
                              )}
                            </div>
                            
                            {/* Preview of changes */}
                            {version.data.projectName && (
                              <div className="mt-2 pt-2 border-t border-border/50">
                                <p className="text-xs text-muted-foreground truncate">
                                  <span className="font-medium">Project:</span> {version.data.projectName}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};