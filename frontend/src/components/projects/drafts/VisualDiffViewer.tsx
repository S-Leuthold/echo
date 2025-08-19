/**
 * VisualDiffViewer - Side-by-Side Comparison Component
 * 
 * Provides visual comparison between two draft versions with
 * accept/reject controls for individual changes.
 * 
 * Part of Phase 4B: Draft UI Components
 */

import React, { useState, useMemo, useCallback } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  ArrowLeft, ArrowRight, Check, X, Info, 
  FileText, Clock, User, ChevronLeft, ChevronRight,
  Download, Copy, RefreshCw
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { type DraftVersion } from '@/utils/draftManager';

interface FieldDiff {
  field: string;
  label: string;
  type: 'added' | 'removed' | 'modified' | 'unchanged';
  oldValue?: any;
  newValue?: any;
  accepted?: boolean; // For tracking user decisions
}

interface VisualDiffViewerProps {
  oldVersion: DraftVersion;
  newVersion: DraftVersion;
  onAcceptChange?: (field: string, value: any) => void;
  onRejectChange?: (field: string) => void;
  onAcceptAll?: (changes: FieldDiff[]) => void;
  onRejectAll?: () => void;
  onClose?: () => void;
  showActions?: boolean;
  viewMode?: 'unified' | 'split';
}

const FIELD_LABELS: Record<string, string> = {
  projectName: 'Project Name',
  centralQuestion: 'Central Question',
  whyItMatters: 'Why It Matters',
  workstreams: 'Workstreams',
  description: 'Description',
  objective: 'Objective'
};

export const VisualDiffViewer: React.FC<VisualDiffViewerProps> = ({
  oldVersion,
  newVersion,
  onAcceptChange,
  onRejectChange,
  onAcceptAll,
  onRejectAll,
  onClose,
  showActions = true,
  viewMode: initialViewMode = 'split'
}) => {
  const [viewMode, setViewMode] = useState<'unified' | 'split'>(initialViewMode);
  const [acceptedChanges, setAcceptedChanges] = useState<Set<string>>(new Set());
  const [rejectedChanges, setRejectedChanges] = useState<Set<string>>(new Set());

  // Calculate differences between versions
  const diffs = useMemo((): FieldDiff[] => {
    const allFields = new Set([
      ...Object.keys(oldVersion.data),
      ...Object.keys(newVersion.data)
    ]);

    return Array.from(allFields).map(field => {
      const oldValue = oldVersion.data[field];
      const newValue = newVersion.data[field];
      const label = FIELD_LABELS[field] || field.charAt(0).toUpperCase() + field.slice(1);

      if (oldValue === undefined && newValue !== undefined) {
        return {
          field,
          label,
          type: 'added' as const,
          newValue,
          accepted: acceptedChanges.has(field)
        };
      } else if (oldValue !== undefined && newValue === undefined) {
        return {
          field,
          label,
          type: 'removed' as const,
          oldValue,
          accepted: acceptedChanges.has(field)
        };
      } else if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
        return {
          field,
          label,
          type: 'modified' as const,
          oldValue,
          newValue,
          accepted: acceptedChanges.has(field)
        };
      } else {
        return {
          field,
          label,
          type: 'unchanged' as const,
          oldValue,
          newValue,
          accepted: false
        };
      }
    }).sort((a, b) => {
      // Sort by change type priority, then alphabetically
      const typePriority = { added: 1, modified: 2, removed: 3, unchanged: 4 };
      const aPriority = typePriority[a.type];
      const bPriority = typePriority[b.type];
      
      if (aPriority !== bPriority) {
        return aPriority - bPriority;
      }
      
      return a.label.localeCompare(b.label);
    });
  }, [oldVersion.data, newVersion.data, acceptedChanges]);

  const changesCount = useMemo(() => {
    return diffs.filter(diff => diff.type !== 'unchanged').length;
  }, [diffs]);

  const acceptedCount = useMemo(() => {
    return diffs.filter(diff => diff.type !== 'unchanged' && acceptedChanges.has(diff.field)).length;
  }, [diffs, acceptedChanges]);

  const handleAcceptChange = useCallback((field: string, value: any) => {
    setAcceptedChanges(prev => new Set(prev).add(field));
    setRejectedChanges(prev => {
      const newSet = new Set(prev);
      newSet.delete(field);
      return newSet;
    });
    onAcceptChange?.(field, value);
  }, [onAcceptChange]);

  const handleRejectChange = useCallback((field: string) => {
    setRejectedChanges(prev => new Set(prev).add(field));
    setAcceptedChanges(prev => {
      const newSet = new Set(prev);
      newSet.delete(field);
      return newSet;
    });
    onRejectChange?.(field);
  }, [onRejectChange]);

  const handleAcceptAll = useCallback(() => {
    const changedFields = diffs.filter(diff => diff.type !== 'unchanged').map(diff => diff.field);
    setAcceptedChanges(new Set(changedFields));
    setRejectedChanges(new Set());
    onAcceptAll?.(diffs.filter(diff => diff.type !== 'unchanged'));
  }, [diffs, onAcceptAll]);

  const handleRejectAll = useCallback(() => {
    setAcceptedChanges(new Set());
    const changedFields = diffs.filter(diff => diff.type !== 'unchanged').map(diff => diff.field);
    setRejectedChanges(new Set(changedFields));
    onRejectAll?.();
  }, [diffs, onRejectAll]);

  const renderValue = (value: any, type: 'old' | 'new'): React.ReactNode => {
    if (value === undefined || value === null) {
      return <span className="text-muted-foreground italic">Empty</span>;
    }

    if (Array.isArray(value)) {
      return (
        <div className="space-y-1">
          {value.map((item, index) => (
            <div key={index} className="flex items-start space-x-2 text-sm">
              <span className="text-muted-foreground">•</span>
              <span>{typeof item === 'object' ? item.name || JSON.stringify(item) : String(item)}</span>
            </div>
          ))}
        </div>
      );
    }

    if (typeof value === 'object') {
      return (
        <div className="space-y-1 text-sm">
          {Object.entries(value).map(([key, val]) => (
            <div key={key} className="flex space-x-2">
              <span className="font-medium text-muted-foreground">{key}:</span>
              <span>{String(val)}</span>
            </div>
          ))}
        </div>
      );
    }

    return <span className="whitespace-pre-wrap">{String(value)}</span>;
  };

  const getChangeTypeColor = (type: FieldDiff['type']): string => {
    switch (type) {
      case 'added':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'removed':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'modified':
        return 'text-blue-600 bg-blue-50 border-blue-200';
      default:
        return 'text-muted-foreground bg-muted/30 border-border';
    }
  };

  const getChangeIcon = (type: FieldDiff['type']): React.ReactNode => {
    switch (type) {
      case 'added':
        return <span className="text-green-600 font-bold">+</span>;
      case 'removed':
        return <span className="text-red-600 font-bold">-</span>;
      case 'modified':
        return <span className="text-blue-600 font-bold">~</span>;
      default:
        return <span className="text-muted-foreground">≡</span>;
    }
  };

  return (
    <Card className="w-full">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              {onClose && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="h-8 w-8 p-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
              )}
              <h3 className="font-semibold">Version Comparison</h3>
              <Badge variant="outline">
                {changesCount} {changesCount === 1 ? 'change' : 'changes'}
              </Badge>
              {acceptedCount > 0 && (
                <Badge variant="secondary" className="bg-green-100 text-green-800">
                  {acceptedCount} accepted
                </Badge>
              )}
            </div>
            <div className="flex items-center space-x-4 text-sm text-muted-foreground">
              <div className="flex items-center space-x-1">
                <ArrowLeft className="w-3 h-3" />
                <span>v{oldVersion.version}</span>
                <Clock className="w-3 h-3 ml-2" />
                <span>{formatDistanceToNow(oldVersion.timestamp, { addSuffix: true })}</span>
              </div>
              <ArrowRight className="w-4 h-4" />
              <div className="flex items-center space-x-1">
                <span>v{newVersion.version}</span>
                <Clock className="w-3 h-3 ml-2" />
                <span>{formatDistanceToNow(newVersion.timestamp, { addSuffix: true })}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Tabs value={viewMode} onValueChange={(value) => setViewMode(value as any)}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="split" className="text-xs">Split</TabsTrigger>
                <TabsTrigger value="unified" className="text-xs">Unified</TabsTrigger>
              </TabsList>
            </Tabs>

            {showActions && changesCount > 0 && (
              <div className="flex space-x-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleAcceptAll}
                  className="text-xs text-green-600 hover:text-green-700"
                >
                  <Check className="w-3 h-3 mr-1" />
                  Accept All
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleRejectAll}
                  className="text-xs text-red-600 hover:text-red-700"
                >
                  <X className="w-3 h-3 mr-1" />
                  Reject All
                </Button>
              </div>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <ScrollArea className="h-[600px]">
          <div className="p-4 space-y-3">
            {diffs.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="w-12 h-12 text-muted-foreground/50 mx-auto mb-2" />
                <p className="text-muted-foreground">No differences found between versions</p>
              </div>
            ) : (
              diffs.map(diff => {
                if (diff.type === 'unchanged') return null;

                const isAccepted = acceptedChanges.has(diff.field);
                const isRejected = rejectedChanges.has(diff.field);

                return (
                  <Card
                    key={diff.field}
                    className={`border-l-4 ${
                      isAccepted 
                        ? 'border-l-green-500 bg-green-50/50' 
                        : isRejected 
                        ? 'border-l-red-500 bg-red-50/50'
                        : getChangeTypeColor(diff.type)
                    }`}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center space-x-2">
                          {getChangeIcon(diff.type)}
                          <h4 className="font-medium">{diff.label}</h4>
                          <Badge variant="outline" className="text-xs">
                            {diff.type}
                          </Badge>
                        </div>

                        {showActions && (
                          <div className="flex space-x-1">
                            {!isAccepted && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleAcceptChange(
                                  diff.field, 
                                  diff.type === 'removed' ? undefined : diff.newValue
                                )}
                                className="h-6 w-6 p-0 text-green-600 hover:text-green-700 hover:bg-green-100"
                                title="Accept change"
                              >
                                <Check className="w-3 h-3" />
                              </Button>
                            )}
                            {!isRejected && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleRejectChange(diff.field)}
                                className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-100"
                                title="Reject change"
                              >
                                <X className="w-3 h-3" />
                              </Button>
                            )}
                          </div>
                        )}
                      </div>

                      {viewMode === 'split' ? (
                        <div className="grid grid-cols-2 gap-4">
                          {/* Old Value */}
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                              <ArrowLeft className="w-3 h-3" />
                              <span>Version {oldVersion.version}</span>
                              {diff.type === 'added' && (
                                <Badge variant="outline" className="text-xs">Not present</Badge>
                              )}
                            </div>
                            <div className={`p-3 rounded border bg-card ${
                              diff.type === 'removed' ? 'bg-red-50 border-red-200' :
                              diff.type === 'modified' ? 'bg-red-50 border-red-200' : ''
                            }`}>
                              {diff.type === 'added' ? (
                                <span className="text-muted-foreground italic">Not present</span>
                              ) : (
                                renderValue(diff.oldValue, 'old')
                              )}
                            </div>
                          </div>

                          {/* New Value */}
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                              <ArrowRight className="w-3 h-3" />
                              <span>Version {newVersion.version}</span>
                              {diff.type === 'removed' && (
                                <Badge variant="outline" className="text-xs">Removed</Badge>
                              )}
                            </div>
                            <div className={`p-3 rounded border bg-card ${
                              diff.type === 'added' ? 'bg-green-50 border-green-200' :
                              diff.type === 'modified' ? 'bg-green-50 border-green-200' : ''
                            }`}>
                              {diff.type === 'removed' ? (
                                <span className="text-muted-foreground italic">Removed</span>
                              ) : (
                                renderValue(diff.newValue, 'new')
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        // Unified view
                        <div className="space-y-2">
                          {diff.type === 'modified' && (
                            <>
                              <div className="flex items-center space-x-2 text-xs text-red-600">
                                <span>- Old value:</span>
                              </div>
                              <div className="p-3 rounded border bg-red-50 border-red-200">
                                {renderValue(diff.oldValue, 'old')}
                              </div>
                              <div className="flex items-center space-x-2 text-xs text-green-600">
                                <span>+ New value:</span>
                              </div>
                              <div className="p-3 rounded border bg-green-50 border-green-200">
                                {renderValue(diff.newValue, 'new')}
                              </div>
                            </>
                          )}
                          
                          {diff.type === 'added' && (
                            <>
                              <div className="flex items-center space-x-2 text-xs text-green-600">
                                <span>+ Added:</span>
                              </div>
                              <div className="p-3 rounded border bg-green-50 border-green-200">
                                {renderValue(diff.newValue, 'new')}
                              </div>
                            </>
                          )}
                          
                          {diff.type === 'removed' && (
                            <>
                              <div className="flex items-center space-x-2 text-xs text-red-600">
                                <span>- Removed:</span>
                              </div>
                              <div className="p-3 rounded border bg-red-50 border-red-200">
                                {renderValue(diff.oldValue, 'old')}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};