/**
 * MergeConflictResolver - Interactive Three-Way Merge Resolution
 * 
 * Provides intelligent conflict resolution for complex merge scenarios
 * with side-by-side comparison and manual merge capabilities.
 * 
 * Part of Phase 4B: Draft UI Components
 */

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  GitMerge, AlertTriangle, Check, X, RefreshCw, 
  ChevronLeft, ChevronRight, Copy, Undo, 
  FileText, Clock, User, Info, Download
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { type DraftVersion, type DraftConflictResolution } from '@/utils/draftManager';

interface ConflictField {
  field: string;
  label: string;
  baseValue: any;      // Original value (common ancestor)
  currentValue: any;   // Current working value
  incomingValue: any;  // Value from draft being merged
  resolution: 'current' | 'incoming' | 'manual' | 'unresolved';
  manualValue?: any;   // User's manual resolution
  confidence: number;  // AI confidence in suggested resolution
}

interface MergeConflictResolverProps {
  baseVersion?: DraftVersion;  // Common ancestor if available
  currentVersion: DraftVersion;
  incomingVersion: DraftVersion;
  conflictResolution: DraftConflictResolution;
  onResolve: (resolvedData: Record<string, any>) => void;
  onCancel: () => void;
  onSaveAsDraft?: (data: Record<string, any>) => void;
  showAdvanced?: boolean;
}

const FIELD_LABELS: Record<string, string> = {
  projectName: 'Project Name',
  centralQuestion: 'Central Question',
  whyItMatters: 'Why It Matters',
  workstreams: 'Workstreams',
  description: 'Description',
  objective: 'Objective'
};

export const MergeConflictResolver: React.FC<MergeConflictResolverProps> = ({
  baseVersion,
  currentVersion,
  incomingVersion,
  conflictResolution,
  onResolve,
  onCancel,
  onSaveAsDraft,
  showAdvanced = true
}) => {
  const [conflictFields, setConflictFields] = useState<ConflictField[]>([]);
  const [activeField, setActiveField] = useState<string | null>(null);
  const [mergeStrategy, setMergeStrategy] = useState<'auto' | 'manual'>('auto');
  const [previewMode, setPreviewMode] = useState(false);

  // Initialize conflict fields from resolution
  useEffect(() => {
    if (!conflictResolution.conflicts) return;

    const fields: ConflictField[] = conflictResolution.conflicts.map(conflict => {
      const label = FIELD_LABELS[conflict.field] || 
        conflict.field.charAt(0).toUpperCase() + conflict.field.slice(1);
      
      // Calculate confidence based on change patterns
      let confidence = 0.7; // Default moderate confidence
      
      // Higher confidence for simple additions/removals
      if (!conflict.currentValue && conflict.draftValue) confidence = 0.9;
      if (conflict.currentValue && !conflict.draftValue) confidence = 0.8;
      
      // Lower confidence for complex modifications
      if (typeof conflict.currentValue === 'object' && typeof conflict.draftValue === 'object') {
        confidence = 0.5;
      }
      
      return {
        field: conflict.field,
        label,
        baseValue: baseVersion?.data[conflict.field],
        currentValue: conflict.currentValue,
        incomingValue: conflict.draftValue,
        resolution: 'unresolved',
        confidence,
      };
    });

    setConflictFields(fields);
    if (fields.length > 0) {
      setActiveField(fields[0].field);
    }
  }, [conflictResolution, baseVersion]);

  // Auto-resolve conflicts with high confidence
  useEffect(() => {
    if (mergeStrategy === 'auto') {
      setConflictFields(prev => prev.map(field => {
        if (field.resolution === 'unresolved' && field.confidence > 0.8) {
          // Use suggested value for high-confidence resolutions
          if (!field.currentValue && field.incomingValue) {
            return { ...field, resolution: 'incoming' };
          }
          if (field.currentValue && !field.incomingValue) {
            return { ...field, resolution: 'current' };
          }
          // For modifications, prefer newer (incoming) value
          return { ...field, resolution: 'incoming' };
        }
        return field;
      }));
    }
  }, [mergeStrategy]);

  const unresolvedCount = useMemo(() => {
    return conflictFields.filter(field => field.resolution === 'unresolved').length;
  }, [conflictFields]);

  const updateFieldResolution = useCallback((fieldName: string, resolution: ConflictField['resolution'], manualValue?: any) => {
    setConflictFields(prev => prev.map(field => 
      field.field === fieldName 
        ? { ...field, resolution, manualValue }
        : field
    ));
  }, []);

  const handleManualEdit = useCallback((fieldName: string, value: string) => {
    updateFieldResolution(fieldName, 'manual', value);
  }, [updateFieldResolution]);

  const generateMergedData = useCallback((): Record<string, any> => {
    const mergedData = { ...currentVersion.data };

    conflictFields.forEach(field => {
      switch (field.resolution) {
        case 'current':
          mergedData[field.field] = field.currentValue;
          break;
        case 'incoming':
          mergedData[field.field] = field.incomingValue;
          break;
        case 'manual':
          mergedData[field.field] = field.manualValue;
          break;
        case 'unresolved':
          // Keep current value for unresolved conflicts
          mergedData[field.field] = field.currentValue;
          break;
      }
    });

    return mergedData;
  }, [conflictFields, currentVersion.data]);

  const handleResolve = useCallback(() => {
    if (unresolvedCount > 0) {
      // Show warning or require confirmation
      return;
    }
    
    const resolvedData = generateMergedData();
    onResolve(resolvedData);
  }, [unresolvedCount, generateMergedData, onResolve]);

  const handleAutoResolveAll = useCallback(() => {
    setConflictFields(prev => prev.map(field => {
      if (field.resolution === 'unresolved') {
        // Use confidence-based resolution
        if (field.confidence > 0.7) {
          if (!field.currentValue && field.incomingValue) return { ...field, resolution: 'incoming' };
          if (field.currentValue && !field.incomingValue) return { ...field, resolution: 'current' };
          return { ...field, resolution: 'incoming' }; // Prefer newer for modifications
        }
        return { ...field, resolution: 'current' }; // Conservative default
      }
      return field;
    }));
  }, []);

  const renderValue = (value: any, context: 'base' | 'current' | 'incoming'): React.ReactNode => {
    if (value === undefined || value === null) {
      return <span className="text-muted-foreground italic">Empty</span>;
    }

    if (Array.isArray(value)) {
      return (
        <div className="space-y-1 max-h-32 overflow-y-auto">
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
        <div className="space-y-1 text-sm max-h-32 overflow-y-auto">
          {Object.entries(value).map(([key, val]) => (
            <div key={key} className="flex space-x-2">
              <span className="font-medium text-muted-foreground">{key}:</span>
              <span className="break-words">{String(val)}</span>
            </div>
          ))}
        </div>
      );
    }

    return <div className="whitespace-pre-wrap break-words text-sm">{String(value)}</div>;
  };

  const getResolutionColor = (resolution: ConflictField['resolution']): string => {
    switch (resolution) {
      case 'current':
        return 'border-blue-200 bg-blue-50';
      case 'incoming':
        return 'border-green-200 bg-green-50';
      case 'manual':
        return 'border-purple-200 bg-purple-50';
      default:
        return 'border-orange-200 bg-orange-50';
    }
  };

  const activeFieldData = useMemo(() => {
    return conflictFields.find(field => field.field === activeField);
  }, [conflictFields, activeField]);

  if (conflictFields.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Check className="w-12 h-12 text-green-500 mx-auto mb-4" />
          <h3 className="font-semibold text-lg mb-2">No Conflicts Found</h3>
          <p className="text-muted-foreground mb-4">
            All changes can be merged automatically.
          </p>
          <Button onClick={() => onResolve(generateMergedData())}>
            Complete Merge
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <GitMerge className="w-6 h-6 text-primary" />
              <div>
                <h2 className="font-semibold text-lg">Merge Conflicts</h2>
                <p className="text-sm text-muted-foreground">
                  Resolve {conflictFields.length} conflicts between versions
                </p>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <Tabs value={mergeStrategy} onValueChange={(value) => setMergeStrategy(value as any)}>
                <TabsList>
                  <TabsTrigger value="auto" className="text-xs">Auto</TabsTrigger>
                  <TabsTrigger value="manual" className="text-xs">Manual</TabsTrigger>
                </TabsList>
              </Tabs>
              
              {previewMode ? (
                <Button variant="outline" size="sm" onClick={() => setPreviewMode(false)}>
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Edit
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setPreviewMode(true)}>
                  Preview
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              )}
            </div>
          </div>

          {/* Progress */}
          <div className="flex items-center space-x-4 pt-3 border-t">
            <div className="flex-1 space-y-2">
              <div className="flex justify-between text-sm">
                <span>Resolution Progress</span>
                <span>{conflictFields.length - unresolvedCount} of {conflictFields.length}</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <div 
                  className="bg-primary h-2 rounded-full transition-all duration-300"
                  style={{ width: `${((conflictFields.length - unresolvedCount) / conflictFields.length) * 100}%` }}
                />
              </div>
            </div>
            
            {unresolvedCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleAutoResolveAll}
                className="text-xs"
              >
                <RefreshCw className="w-3 h-3 mr-1" />
                Auto-resolve All
              </Button>
            )}
          </div>
        </CardHeader>
      </Card>

      {/* Conflict Resolution Interface */}
      <div className="grid grid-cols-12 gap-4">
        {/* Conflict List */}
        <div className="col-span-3">
          <Card>
            <CardHeader className="pb-2">
              <h3 className="font-medium text-sm">Conflicts</h3>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-96">
                <div className="space-y-1 p-2">
                  {conflictFields.map((field, index) => (
                    <Button
                      key={field.field}
                      variant={activeField === field.field ? "secondary" : "ghost"}
                      size="sm"
                      onClick={() => setActiveField(field.field)}
                      className="w-full justify-start text-left h-auto p-2"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-xs">{field.label}</span>
                          <Badge 
                            variant={field.resolution === 'unresolved' ? 'destructive' : 'secondary'}
                            className="text-xs"
                          >
                            {field.resolution === 'unresolved' ? 'unresolved' : 'resolved'}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          Confidence: {Math.round(field.confidence * 100)}%
                        </div>
                      </div>
                    </Button>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Active Conflict Resolution */}
        <div className="col-span-9">
          {activeFieldData && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">{activeFieldData.label}</h3>
                    <p className="text-sm text-muted-foreground">
                      Choose the correct value or create a custom merge
                    </p>
                  </div>
                  
                  {activeFieldData.confidence < 0.6 && (
                    <Alert className="w-auto">
                      <AlertTriangle className="w-4 h-4" />
                      <AlertDescription className="text-xs">
                        Low confidence - manual review recommended
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                {/* Three-way comparison */}
                <div className="grid grid-cols-3 gap-4">
                  {/* Base Version */}
                  {baseVersion && (
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        <span>Base (v{baseVersion.version})</span>
                      </div>
                      <div className="p-3 rounded border bg-muted/30 min-h-24">
                        {renderValue(activeFieldData.baseValue, 'base')}
                      </div>
                    </div>
                  )}
                  
                  {/* Current Version */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                        <User className="w-3 h-3" />
                        <span>Current (v{currentVersion.version})</span>
                      </div>
                      <Button
                        size="sm"
                        variant={activeFieldData.resolution === 'current' ? 'default' : 'outline'}
                        onClick={() => updateFieldResolution(activeFieldData.field, 'current')}
                        className="h-6 text-xs"
                      >
                        Use This
                      </Button>
                    </div>
                    <div className={`p-3 rounded border min-h-24 ${
                      activeFieldData.resolution === 'current' ? getResolutionColor('current') : 'bg-card'
                    }`}>
                      {renderValue(activeFieldData.currentValue, 'current')}
                    </div>
                  </div>
                  
                  {/* Incoming Version */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                        <FileText className="w-3 h-3" />
                        <span>Incoming (v{incomingVersion.version})</span>
                      </div>
                      <Button
                        size="sm"
                        variant={activeFieldData.resolution === 'incoming' ? 'default' : 'outline'}
                        onClick={() => updateFieldResolution(activeFieldData.field, 'incoming')}
                        className="h-6 text-xs"
                      >
                        Use This
                      </Button>
                    </div>
                    <div className={`p-3 rounded border min-h-24 ${
                      activeFieldData.resolution === 'incoming' ? getResolutionColor('incoming') : 'bg-card'
                    }`}>
                      {renderValue(activeFieldData.incomingValue, 'incoming')}
                    </div>
                  </div>
                </div>

                {/* Manual Resolution */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Custom Merge</label>
                    <Button
                      size="sm"
                      variant={activeFieldData.resolution === 'manual' ? 'default' : 'outline'}
                      onClick={() => updateFieldResolution(
                        activeFieldData.field, 
                        'manual', 
                        activeFieldData.manualValue || ''
                      )}
                      className="h-6 text-xs"
                    >
                      Use Custom
                    </Button>
                  </div>
                  <Textarea
                    value={activeFieldData.manualValue || ''}
                    onChange={(e) => handleManualEdit(activeFieldData.field, e.target.value)}
                    placeholder="Create a custom merge of the conflicting values..."
                    rows={3}
                    className={`resize-none ${
                      activeFieldData.resolution === 'manual' ? getResolutionColor('manual') : ''
                    }`}
                  />
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Actions */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
              {unresolvedCount > 0 ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-orange-500" />
                  <span>{unresolvedCount} conflicts remaining</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 text-green-500" />
                  <span>All conflicts resolved</span>
                </>
              )}
            </div>

            <div className="flex space-x-2">
              <Button variant="outline" onClick={onCancel}>
                Cancel
              </Button>
              
              {onSaveAsDraft && (
                <Button 
                  variant="outline" 
                  onClick={() => onSaveAsDraft(generateMergedData())}
                >
                  Save as Draft
                </Button>
              )}
              
              <Button 
                onClick={handleResolve}
                disabled={unresolvedCount > 0}
                className="bg-green-600 hover:bg-green-700"
              >
                {unresolvedCount > 0 ? `Resolve ${unresolvedCount} more` : 'Complete Merge'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};