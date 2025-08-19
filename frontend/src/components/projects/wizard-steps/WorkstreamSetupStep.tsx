/**
 * WorkstreamSetupStep Component
 * 
 * Step 2 of the project creation wizard - set up workstreams with categories.
 */

import React, { useState, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { 
  Plus, 
  X, 
  Layers,
  AlertCircle,
  Sparkles
} from 'lucide-react';
import { 
  WorkstreamCreate, 
  ProjectCategory,
  CATEGORY_LABELS,
  CATEGORY_COLORS 
} from '@/types/clean-projects';

interface WorkstreamSetupStepProps {
  workstreams: WorkstreamCreate[];
  onChange: (workstreams: WorkstreamCreate[]) => void;
}

export const WorkstreamSetupStep: React.FC<WorkstreamSetupStepProps> = ({
  workstreams,
  onChange
}) => {
  const [newWorkstream, setNewWorkstream] = useState<Partial<WorkstreamCreate>>({
    name: '',
    category: 'software' as ProjectCategory,
    description: ''
  });
  const [error, setError] = useState<string>('');

  // Initialize with General workstream if empty
  React.useEffect(() => {
    if (workstreams.length === 0) {
      onChange([{
        name: 'General',
        category: 'admin',
        description: 'Default workstream for general tasks'
      }]);
    }
  }, []);

  // Add new workstream
  const handleAddWorkstream = useCallback(() => {
    setError('');
    
    if (!newWorkstream.name?.trim()) {
      setError('Workstream name is required');
      return;
    }

    // Check for duplicate names
    if (workstreams.some(ws => ws.name.toLowerCase() === newWorkstream.name?.toLowerCase())) {
      setError('A workstream with this name already exists');
      return;
    }

    const workstreamToAdd: WorkstreamCreate = {
      name: newWorkstream.name.trim(),
      category: newWorkstream.category as ProjectCategory,
      description: newWorkstream.description?.trim()
    };

    onChange([...workstreams, workstreamToAdd]);
    
    // Reset form
    setNewWorkstream({
      name: '',
      category: 'software',
      description: ''
    });
  }, [newWorkstream, workstreams, onChange]);

  // Remove workstream
  const handleRemoveWorkstream = useCallback((index: number) => {
    onChange(workstreams.filter((_, i) => i !== index));
  }, [workstreams, onChange]);

  // Update workstream
  const handleUpdateWorkstream = useCallback((index: number, updates: Partial<WorkstreamCreate>) => {
    const updated = [...workstreams];
    updated[index] = { ...updated[index], ...updates };
    onChange(updated);
  }, [workstreams, onChange]);

  // Category selector component
  const CategorySelector = ({ value, onChange: onCategoryChange }: {
    value: ProjectCategory;
    onChange: (category: ProjectCategory) => void;
  }) => (
    <div className="grid grid-cols-3 gap-2">
      {(Object.keys(CATEGORY_LABELS) as ProjectCategory[]).map(category => (
        <button
          key={category}
          type="button"
          onClick={() => onCategoryChange(category)}
          className={`
            px-3 py-2 rounded-md text-xs font-medium transition-all
            ${value === category 
              ? CATEGORY_COLORS[category] 
              : 'bg-muted/20 text-muted-foreground hover:bg-muted/40'
            }
          `}
        >
          {CATEGORY_LABELS[category]}
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">Workstreams</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Organize your project into focused streams of work. Sessions will be logged to specific workstreams.
        </p>
      </div>

      {/* Existing Workstreams */}
      {workstreams.length > 0 && (
        <div className="space-y-3">
          <Label className="text-xs font-medium text-muted-foreground">
            Current Workstreams ({workstreams.length})
          </Label>
          <div className="space-y-2">
            {workstreams.map((ws, index) => (
              <div 
                key={index}
                className="flex items-center gap-2 p-3 rounded-lg bg-card border border-border/50"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{ws.name}</span>
                    <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${CATEGORY_COLORS[ws.category]}`}>
                      {CATEGORY_LABELS[ws.category]}
                    </span>
                  </div>
                  {ws.description && (
                    <p className="text-xs text-muted-foreground mt-1">{ws.description}</p>
                  )}
                </div>
                {ws.name !== 'General' && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveWorkstream(index)}
                    className="h-8 w-8 p-0 hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add New Workstream */}
      <div className="space-y-4 p-4 rounded-lg bg-muted/10 border border-border/50">
        <Label className="flex items-center gap-2 text-sm font-medium">
          <Plus className="w-4 h-4" />
          Add Workstream
        </Label>
        
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="workstream-name" className="text-xs">
              Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="workstream-name"
              type="text"
              placeholder="e.g., Backend Development, Research, Design"
              value={newWorkstream.name || ''}
              onChange={(e) => setNewWorkstream({ ...newWorkstream, name: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddWorkstream();
                }
              }}
              maxLength={100}
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs">
              Category <span className="text-destructive">*</span>
            </Label>
            <CategorySelector
              value={newWorkstream.category as ProjectCategory}
              onChange={(category) => setNewWorkstream({ ...newWorkstream, category })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="workstream-description" className="text-xs">
              Description <span className="text-xs text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="workstream-description"
              type="text"
              placeholder="Brief description of this workstream..."
              value={newWorkstream.description || ''}
              onChange={(e) => setNewWorkstream({ ...newWorkstream, description: e.target.value })}
              maxLength={500}
            />
          </div>

          {error && (
            <p className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {error}
            </p>
          )}

          <Button
            type="button"
            onClick={handleAddWorkstream}
            disabled={!newWorkstream.name?.trim()}
            className="w-full bg-accent/10 hover:bg-accent/20 text-accent border border-accent/20"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Workstream
          </Button>
        </div>
      </div>

      {/* Info Box */}
      <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/30">
        <div className="flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5" />
          <div className="space-y-1">
            <p className="text-xs font-medium text-blue-900 dark:text-blue-100">
              Why Workstreams?
            </p>
            <p className="text-xs text-blue-800 dark:text-blue-200">
              Workstreams help you track time and progress on different aspects of your project. 
              Sessions are logged to specific workstreams, giving you detailed analytics.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};