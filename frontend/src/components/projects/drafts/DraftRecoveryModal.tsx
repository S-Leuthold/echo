/**
 * DraftRecoveryModal - Smart Draft Recovery Interface
 * 
 * Provides intelligent draft recovery with confidence scoring,
 * matching the clean aesthetic of ProjectWizardEnhanced.
 * 
 * Part of Phase 4B: Draft UI Components
 */

import React, { useState, useMemo, useCallback } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  FileText, Clock, AlertTriangle, CheckCircle, 
  Trash2, Download, ArrowRight, Info
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { type DraftVersion } from '@/utils/draftManager';

interface DraftRecoveryItem {
  draft: DraftVersion;
  confidence: number;
  changes: string[];
  riskLevel: 'low' | 'medium' | 'high';
  recommendation: 'recover' | 'review' | 'discard';
}

interface DraftRecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableDrafts: DraftVersion[];
  currentData?: Record<string, any>;
  onRecover: (draft: DraftVersion) => void;
  onDelete: (draftId: string) => void;
  onDeleteAll?: () => void;
  title?: string;
}

const RISK_COLORS = {
  low: 'text-green-600 bg-green-50 border-green-200',
  medium: 'text-yellow-600 bg-yellow-50 border-yellow-200',
  high: 'text-red-600 bg-red-50 border-red-200'
} as const;

const SOURCE_LABELS = {
  manual: 'Manual Save',
  auto: 'Auto Save',
  error: 'Error Recovery'
} as const;

export const DraftRecoveryModal: React.FC<DraftRecoveryModalProps> = ({
  isOpen,
  onClose,
  availableDrafts,
  currentData = {},
  onRecover,
  onDelete,
  onDeleteAll,
  title = 'Recover Draft'
}) => {
  const [selectedDraft, setSelectedDraft] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState<string | null>(null);

  // Analyze drafts and calculate recovery recommendations
  const recoveryItems = useMemo((): DraftRecoveryItem[] => {
    return availableDrafts.map(draft => {
      const changes = [];
      let confidence = 0.8; // Base confidence
      let riskLevel: DraftRecoveryItem['riskLevel'] = 'low';

      // Analyze changes compared to current data
      const draftFields = Object.keys(draft.data);
      const currentFields = Object.keys(currentData);

      // Check for new fields in draft
      for (const field of draftFields) {
        if (!currentFields.includes(field)) {
          changes.push(`Added ${field}`);
          confidence += 0.1;
        } else if (JSON.stringify(draft.data[field]) !== JSON.stringify(currentData[field])) {
          changes.push(`Modified ${field}`);
          
          // Reduce confidence for complex modifications
          if (typeof draft.data[field] === 'object' && typeof currentData[field] === 'object') {
            confidence -= 0.2;
          }
        }
      }

      // Check for removed fields
      for (const field of currentFields) {
        if (!draftFields.includes(field)) {
          changes.push(`Removed ${field}`);
          confidence -= 0.3;
          riskLevel = 'medium';
        }
      }

      // Adjust confidence based on draft age
      const ageInHours = (Date.now() - draft.timestamp.getTime()) / (1000 * 60 * 60);
      if (ageInHours > 24) {
        confidence -= 0.2;
        riskLevel = 'medium';
      }
      if (ageInHours > 168) { // 1 week
        confidence -= 0.3;
        riskLevel = 'high';
      }

      // Adjust based on source
      if (draft.source === 'error') {
        confidence -= 0.1;
        riskLevel = riskLevel === 'low' ? 'medium' : riskLevel;
      } else if (draft.source === 'auto') {
        confidence += 0.1;
      }

      // Determine recommendation
      let recommendation: DraftRecoveryItem['recommendation'] = 'recover';
      if (confidence < 0.4 || riskLevel === 'high') {
        recommendation = 'discard';
      } else if (confidence < 0.7 || riskLevel === 'medium') {
        recommendation = 'review';
      }

      return {
        draft,
        confidence: Math.max(0, Math.min(1, confidence)),
        changes: changes.length > 0 ? changes : ['No significant changes'],
        riskLevel,
        recommendation
      };
    }).sort((a, b) => {
      // Sort by recommendation priority, then by confidence, then by recency
      const recPriority = { recover: 3, review: 2, discard: 1 };
      if (recPriority[a.recommendation] !== recPriority[b.recommendation]) {
        return recPriority[b.recommendation] - recPriority[a.recommendation];
      }
      if (a.confidence !== b.confidence) {
        return b.confidence - a.confidence;
      }
      return b.draft.timestamp.getTime() - a.draft.timestamp.getTime();
    });
  }, [availableDrafts, currentData]);

  const handleRecover = useCallback((draft: DraftVersion) => {
    onRecover(draft);
    onClose();
  }, [onRecover, onClose]);

  const handleDelete = useCallback((draftId: string) => {
    onDelete(draftId);
    if (selectedDraft === draftId) {
      setSelectedDraft(null);
    }
    if (showDetails === draftId) {
      setShowDetails(null);
    }
  }, [onDelete, selectedDraft, showDetails]);

  const getRecommendationColor = (recommendation: DraftRecoveryItem['recommendation']): string => {
    switch (recommendation) {
      case 'recover':
        return 'text-green-600 bg-green-100';
      case 'review':
        return 'text-yellow-600 bg-yellow-100';
      case 'discard':
        return 'text-red-600 bg-red-100';
    }
  };

  const getRecommendationIcon = (recommendation: DraftRecoveryItem['recommendation']): React.ReactNode => {
    switch (recommendation) {
      case 'recover':
        return <CheckCircle className="w-4 h-4" />;
      case 'review':
        return <Info className="w-4 h-4" />;
      case 'discard':
        return <AlertTriangle className="w-4 h-4" />;
    }
  };

  if (recoveryItems.length === 0) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="w-[500px] max-w-[500px]">
          <div className="text-center space-y-4 py-8">
            <FileText className="w-12 h-12 text-muted-foreground/50 mx-auto" />
            <div>
              <h3 className="font-semibold text-lg mb-2">No Drafts Found</h3>
              <p className="text-sm text-muted-foreground">
                There are no saved drafts to recover.
              </p>
            </div>
            <Button onClick={onClose}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[700px] max-w-[700px] h-[600px] max-h-[600px] flex flex-col">
        
        {/* Header */}
        <div className="border-b border-border pb-4 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">{title}</h2>
              <p className="text-sm text-muted-foreground">
                Found {recoveryItems.length} draft{recoveryItems.length === 1 ? '' : 's'} to review
              </p>
            </div>
            
            {onDeleteAll && recoveryItems.length > 1 && (
              <Button
                variant="outline"
                size="sm"
                onClick={onDeleteAll}
                className="text-red-600 hover:text-red-700"
              >
                <Trash2 className="w-3 h-3 mr-1" />
                Delete All
              </Button>
            )}
          </div>
        </div>

        {/* Draft List */}
        <ScrollArea className="flex-1">
          <div className="space-y-3">
            {recoveryItems.map((item) => (
              <div
                key={item.draft.id}
                className={`
                  border rounded-lg p-4 cursor-pointer transition-all
                  ${selectedDraft === item.draft.id 
                    ? 'border-primary bg-primary/5' 
                    : 'border-border hover:border-primary/50'
                  }
                `}
                onClick={() => setSelectedDraft(
                  selectedDraft === item.draft.id ? null : item.draft.id
                )}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 space-y-2">
                    {/* Header */}
                    <div className="flex items-center space-x-2">
                      <Badge variant="secondary" className="text-xs">
                        v{item.draft.version}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {SOURCE_LABELS[item.draft.source]}
                      </Badge>
                      <Badge 
                        className={`text-xs ${getRecommendationColor(item.recommendation)}`}
                      >
                        {getRecommendationIcon(item.recommendation)}
                        <span className="ml-1 capitalize">{item.recommendation}</span>
                      </Badge>
                    </div>

                    {/* Metadata */}
                    <div className="flex items-center space-x-4 text-xs text-muted-foreground">
                      <div className="flex items-center space-x-1">
                        <Clock className="w-3 h-3" />
                        <span>{formatDistanceToNow(item.draft.timestamp, { addSuffix: true })}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <span>Confidence: {Math.round(item.confidence * 100)}%</span>
                      </div>
                      <div className={`px-2 py-1 rounded border text-xs ${RISK_COLORS[item.riskLevel]}`}>
                        {item.riskLevel} risk
                      </div>
                    </div>

                    {/* Changes Summary */}
                    <div className="space-y-1">
                      <p className="text-sm font-medium">Changes:</p>
                      <div className="text-xs text-muted-foreground">
                        {item.changes.slice(0, 3).map((change, index) => (
                          <div key={index}>• {change}</div>
                        ))}
                        {item.changes.length > 3 && (
                          <div 
                            className="text-blue-600 cursor-pointer hover:underline"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowDetails(showDetails === item.draft.id ? null : item.draft.id);
                            }}
                          >
                            + {item.changes.length - 3} more changes
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Detailed Changes */}
                    {showDetails === item.draft.id && item.changes.length > 3 && (
                      <div className="mt-2 pt-2 border-t border-border">
                        <div className="text-xs text-muted-foreground space-y-1">
                          {item.changes.slice(3).map((change, index) => (
                            <div key={index}>• {change}</div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Preview of key data */}
                    {item.draft.data.projectName && (
                      <div className="mt-2 pt-2 border-t border-border">
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium">Project:</span> {item.draft.data.projectName}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex space-x-1 ml-4">
                    <Button
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRecover(item.draft);
                      }}
                      className="h-8 text-xs"
                      disabled={item.recommendation === 'discard'}
                    >
                      <ArrowRight className="w-3 h-3 mr-1" />
                      Recover
                    </Button>
                    
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(item.draft.id);
                      }}
                      className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>

                {/* Risk Warning */}
                {item.riskLevel === 'high' && (
                  <Alert className="mt-3">
                    <AlertTriangle className="w-4 h-4" />
                    <AlertDescription className="text-xs">
                      This draft is quite old or has significant conflicts. 
                      Review carefully before recovering.
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            ))}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="border-t border-border pt-4 mt-4">
          <div className="flex justify-between items-center">
            <div className="text-xs text-muted-foreground">
              Select a draft above to recover your work
            </div>
            
            <div className="flex space-x-2">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};