/**
 * ProjectBasicsStep Component
 * 
 * Step 1 of the project creation wizard - captures essential project information.
 */

import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { AlertCircle, Target, FileText, Lightbulb } from 'lucide-react';
import { ProjectCreateRequest } from '@/types/clean-projects';

interface ProjectBasicsStepProps {
  data: Partial<ProjectCreateRequest>;
  validation: Record<string, string>;
  onChange: (updates: Partial<ProjectCreateRequest>) => void;
}

// Quick project templates
const PROJECT_TEMPLATES = [
  { name: 'Software Project', objective: 'Launch version 1.0', category: 'software' },
  { name: 'Research Paper', objective: 'Complete first draft by deadline', category: 'research' },
  { name: 'Marketing Campaign', objective: 'Increase engagement by 25%', category: 'marketing' },
  { name: 'Personal Learning', objective: 'Complete course and build portfolio project', category: 'learning' }
];

export const ProjectBasicsStep: React.FC<ProjectBasicsStepProps> = ({
  data,
  validation,
  onChange
}) => {
  const [showTemplates, setShowTemplates] = useState(false);
  
  const applyTemplate = (template: typeof PROJECT_TEMPLATES[0]) => {
    onChange({ 
      name: template.name,
      objective: template.objective 
    });
    setShowTemplates(false);
  };
  
  return (
    <div className="space-y-6">
      {/* Quick Templates */}
      {(!data.name || showTemplates) && (
        <div className="space-y-2 p-3 bg-muted/30 rounded-lg border border-border/50">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Lightbulb className="w-3 h-3" />
              Quick Start Templates
            </Label>
            {data.name && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowTemplates(!showTemplates)}
                className="text-xs h-6 px-2"
              >
                {showTemplates ? 'Hide' : 'Show'}
              </Button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {PROJECT_TEMPLATES.map((template, idx) => (
              <Button
                key={idx}
                variant="outline"
                size="sm"
                onClick={() => applyTemplate(template)}
                className="justify-start text-xs h-8 bg-background hover:bg-muted"
              >
                {template.name}
              </Button>
            ))}
          </div>
        </div>
      )}
      
      {/* Project Name */}
      <div className="space-y-2">
        <Label htmlFor="project-name" className="flex items-center gap-2 text-sm font-medium">
          Project Name
          <span className="text-destructive">*</span>
        </Label>
        <Input
          id="project-name"
          type="text"
          placeholder="e.g., Mobile App Redesign, Research Paper, Portfolio Website"
          value={data.name || ''}
          onChange={(e) => onChange({ name: e.target.value })}
          className={validation.name ? 'border-destructive' : ''}
          maxLength={200}
          autoFocus
        />
        {validation.name && (
          <p className="text-xs text-destructive flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            {validation.name}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          A clear, memorable name for your project
        </p>
      </div>

      {/* Project Objective */}
      <div className="space-y-2">
        <Label htmlFor="project-objective" className="flex items-center gap-2 text-sm font-medium">
          <Target className="w-4 h-4 text-muted-foreground" />
          What does success look like?
          <span className="text-xs text-muted-foreground ml-2">(recommended)</span>
        </Label>
        <Input
          id="project-objective"
          type="text"
          placeholder="e.g., Launch v2.0 by Q2, Complete first draft, Get 1000 users"
          value={data.objective || ''}
          onChange={(e) => onChange({ objective: e.target.value })}
          className={validation.objective ? 'border-yellow-500' : ''}
          maxLength={500}
        />
        {validation.objective && (
          <p className="text-xs text-yellow-600 dark:text-yellow-400 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            {validation.objective}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          One sentence describing your end goal
        </p>
      </div>

      {/* Project Description */}
      <div className="space-y-2">
        <Label htmlFor="project-description" className="flex items-center gap-2 text-sm font-medium">
          <FileText className="w-4 h-4 text-muted-foreground" />
          Description
          <span className="text-xs text-muted-foreground ml-2">(optional)</span>
        </Label>
        <Textarea
          id="project-description"
          placeholder="Add any additional context, background, or details about this project..."
          value={data.description || ''}
          onChange={(e) => onChange({ description: e.target.value })}
          className="min-h-[100px] resize-none"
          maxLength={1000}
        />
        <p className="text-xs text-muted-foreground">
          {data.description?.length || 0}/1000 characters
        </p>
      </div>

      {/* Estimated Hours (Optional) */}
      <div className="space-y-2">
        <Label htmlFor="estimated-hours" className="flex items-center gap-2 text-sm font-medium">
          Estimated Hours
          <span className="text-xs text-muted-foreground ml-2">(optional)</span>
        </Label>
        <div className="flex items-center gap-2 max-w-[200px]">
          <Input
            id="estimated-hours"
            type="number"
            placeholder="40"
            value={data.estimated_hours || ''}
            onChange={(e) => {
              const value = e.target.value ? parseFloat(e.target.value) : undefined;
              onChange({ estimated_hours: value });
            }}
            min={1}
            max={10000}
            step={0.5}
          />
          <span className="text-sm text-muted-foreground">hours</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Total time estimate for the entire project
        </p>
      </div>

      {/* Quick Tips */}
      <div className="p-4 rounded-lg bg-muted/20 border border-border/50">
        <h4 className="text-sm font-medium mb-2">Quick Tips</h4>
        <ul className="space-y-1 text-xs text-muted-foreground">
          <li className="flex items-start gap-2">
            <span className="text-accent">•</span>
            <span>Keep project names concise and action-oriented</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-accent">•</span>
            <span>A clear objective helps AI suggest better daily tasks</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-accent">•</span>
            <span>You can always edit these details later</span>
          </li>
        </ul>
      </div>
    </div>
  );
};