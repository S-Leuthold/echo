/**
 * UnifiedProjectCreator Component
 * 
 * Simplified, reliable project creation focused on the essential baseline:
 * - Clear project identity and goals
 * - Immediate session logging capability
 * - Foundation for rich analytics to grow from
 */

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ProjectType, ProjectCategory, HierarchicalProjectFormData, WorkstreamCreate } from '@/types/projects';
import { useHierarchicalProjects } from '@/hooks/projects/useProjects';
import { Save, X, Calendar, Clock } from 'lucide-react';

interface UnifiedProjectCreatorProps {
  selectedCategory?: string;
  onProjectCreated: (project: any) => void;
  onCancel: () => void;
  isCreating: boolean;
  onCreatingChange: (creating: boolean) => void;
}

// Type labels for better UX
const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  software: 'Software Development',
  research: 'Research',
  writing: 'Writing',
  creative: 'Creative',
  admin: 'Administrative',
  personal: 'Personal'
};

export const UnifiedProjectCreator: React.FC<UnifiedProjectCreatorProps> = ({
  selectedCategory,
  onProjectCreated,
  onCancel,
  isCreating,
  onCreatingChange
}) => {
  // Use the hierarchical projects hook
  const { createProject } = useHierarchicalProjects();
  
  // Updated form state for V2 API
  const [formData, setFormData] = useState<HierarchicalProjectFormData & { 
    has_deadline: boolean;
    add_workstreams: boolean;
    workstream_name: string;
    workstream_category: ProjectCategory;
  }>({
    name: '',
    objective: '',
    description: '',
    estimated_hours: 40,
    has_deadline: false,
    due_date: '',
    add_workstreams: false,
    workstream_name: '',
    workstream_category: (selectedCategory as ProjectCategory) || 'admin',
    workstreams: []
  });

  const [error, setError] = useState<string | null>(null);

  // Handle form field updates
  const updateField = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError(null);
  };

  // Submit the project using V2 API
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!formData.name.trim()) {
      setError('Project name is required');
      return;
    }
    if (!formData.objective?.trim()) {
      setError('Project objective is required');
      return;
    }
    if (formData.add_workstreams && !formData.workstream_name.trim()) {
      setError('Workstream name is required when adding workstreams');
      return;
    }

    onCreatingChange(true);
    setError(null);

    try {
      // Prepare project data for V2 API
      const projectData: HierarchicalProjectFormData = {
        name: formData.name.trim(),
        objective: formData.objective.trim(),
        description: formData.description?.trim() || undefined,
        estimated_hours: formData.estimated_hours || undefined,
        due_date: formData.has_deadline && formData.due_date ? formData.due_date : undefined,
        workstreams: []
      };

      // Add workstream if specified
      if (formData.add_workstreams && formData.workstream_name.trim()) {
        projectData.workstreams = [{
          name: formData.workstream_name.trim(),
          category: formData.workstream_category,
          description: `${formData.workstream_name} workstream`
        }];
      }

      // Use the hierarchical projects hook to create the project
      const project = await createProject(projectData);
      console.log('✅ Hierarchical project created successfully:', project);
      
      // Success! Pass the created project back
      onProjectCreated(project);
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      onCreatingChange(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>Create New Project</CardTitle>
          <CardDescription>
            {selectedCategory && selectedCategory in PROJECT_TYPE_LABELS
              ? `Setting up your ${PROJECT_TYPE_LABELS[selectedCategory as ProjectType].toLowerCase()} project`
              : "Define your project with clear goals"}
          </CardDescription>
        </CardHeader>
        
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* Project Name */}
            <div className="space-y-2">
              <Label htmlFor="name">What are you working on? *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Enter a clear, memorable project name"
                className="w-full"
                disabled={isCreating}
              />
            </div>

            {/* Primary Objective */}
            <div className="space-y-2">
              <Label htmlFor="objective">What's the main goal? *</Label>
              <Textarea
                id="objective"
                value={formData.objective}
                onChange={(e) => updateField('objective', e.target.value)}
                placeholder="What does success look like for this project?"
                rows={3}
                className="w-full resize-none"
                disabled={isCreating}
              />
            </div>

            {/* Optional Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Additional Context (Optional)</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Any additional context, background, or notes..."
                rows={2}
                className="w-full resize-none"
                disabled={isCreating}
              />
            </div>

            {/* Time Estimate */}
            <div className="space-y-2">
              <Label htmlFor="hours" className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Estimated Hours (Optional)
              </Label>
              <Input
                id="hours"
                type="number"
                value={formData.estimated_hours}
                onChange={(e) => updateField('estimated_hours', parseInt(e.target.value) || 40)}
                min={1}
                max={10000}
                className="w-32"
                disabled={isCreating}
              />
              <p className="text-sm text-muted-foreground">
                Used for progress tracking and momentum analysis
              </p>
            </div>

            {/* Optional Deadline */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="has_deadline"
                  checked={formData.has_deadline}
                  onChange={(e) => updateField('has_deadline', e.target.checked)}
                  disabled={isCreating}
                />
                <Label htmlFor="has_deadline" className="flex items-center gap-2 cursor-pointer">
                  <Calendar className="w-4 h-4" />
                  This project has a deadline
                </Label>
              </div>
              
              {formData.has_deadline && (
                <Input
                  type="date"
                  value={formData.due_date}
                  onChange={(e) => updateField('due_date', e.target.value)}
                  className="w-48"
                  disabled={isCreating}
                />
              )}
            </div>

            {/* Optional Workstream */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="add_workstreams"
                  checked={formData.add_workstreams}
                  onChange={(e) => updateField('add_workstreams', e.target.checked)}
                  disabled={isCreating}
                />
                <Label htmlFor="add_workstreams" className="cursor-pointer">
                  Add a custom workstream (optional)
                </Label>
              </div>
              <p className="text-sm text-muted-foreground">
                By default, a "General" workstream will be created. Add a custom one if needed.
              </p>
              
              {formData.add_workstreams && (
                <div className="space-y-3 ml-6 border-l-2 border-muted pl-4">
                  <div>
                    <Label htmlFor="workstream_name">Workstream Name</Label>
                    <Input
                      id="workstream_name"
                      value={formData.workstream_name}
                      onChange={(e) => updateField('workstream_name', e.target.value)}
                      placeholder="e.g., Development, Research, Writing"
                      disabled={isCreating}
                    />
                  </div>
                  <div>
                    <Label htmlFor="workstream_category">Category</Label>
                    <select
                      id="workstream_category"
                      value={formData.workstream_category}
                      onChange={(e) => updateField('workstream_category', e.target.value as ProjectCategory)}
                      className="w-full p-2 border border-input rounded-md"
                      disabled={isCreating}
                    >
                      <option value="software">Software</option>
                      <option value="research">Research</option>
                      <option value="writing">Writing</option>
                      <option value="creative">Creative</option>
                      <option value="admin">Administrative</option>
                      <option value="personal">Personal</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Error Display */}
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {/* Action Buttons */}
            <div className="flex justify-end gap-3 pt-6 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isCreating}
              >
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isCreating || !formData.name || !formData.objective}
              >
                <Save className="w-4 h-4 mr-2" />
                {isCreating ? 'Creating Project...' : 'Create Project'}
              </Button>
            </div>

            {/* Success Message */}
            <div className="text-sm text-muted-foreground mt-4 p-4 bg-muted/50 rounded-lg">
              <p className="font-medium mb-2">What happens next:</p>
              <ul className="list-disc list-inside space-y-1 text-sm">
                <li>Your project will be created and ready for session logging</li>
                <li>Weekly summaries will begin generating from your first work session</li>
                <li>Progress tracking and analytics will build up over time</li>
              </ul>
            </div>

          </form>
        </CardContent>
      </Card>
    </div>
  );
};