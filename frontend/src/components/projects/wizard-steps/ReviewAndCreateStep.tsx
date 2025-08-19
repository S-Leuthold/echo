/**
 * ReviewAndCreateStep Component
 * 
 * Step 3 of the project creation wizard - final review before creation.
 */

import React from 'react';
import { 
  Target, 
  FileText, 
  Clock,
  Layers,
  CheckCircle,
  Calendar
} from 'lucide-react';
import { 
  ProjectCreateRequest,
  CATEGORY_LABELS,
  CATEGORY_COLORS 
} from '@/types/clean-projects';

interface ReviewAndCreateStepProps {
  projectData: Partial<ProjectCreateRequest>;
  isSubmitting: boolean;
}

export const ReviewAndCreateStep: React.FC<ReviewAndCreateStepProps> = ({
  projectData,
  isSubmitting
}) => {
  const workstreamCount = projectData.workstreams?.length || 1; // Default "General" workstream

  return (
    <div className="space-y-6">
      {/* Success Preview Banner */}
      <div className="p-4 rounded-lg bg-accent/10 border border-accent/20">
        <div className="flex items-start gap-3">
          <CheckCircle className="w-5 h-5 text-accent mt-0.5" />
          <div className="flex-1">
            <h4 className="text-sm font-medium text-foreground mb-1">
              Ready to Create Your Project
            </h4>
            <p className="text-xs text-muted-foreground">
              Review your project details below. After creation, you'll return to your project list
              where you can start planning sessions during your daily planning workflow.
            </p>
          </div>
        </div>
      </div>

      {/* Project Details Review */}
      <div className="space-y-4">
        <h3 className="text-sm font-medium flex items-center gap-2">
          Project Details
        </h3>

        {/* Name */}
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
            <FileText className="w-4 h-4 text-muted-foreground" />
          </div>
          <div className="flex-1">
            <p className="text-xs text-muted-foreground mb-1">Project Name</p>
            <p className="font-medium">{projectData.name || 'Untitled Project'}</p>
          </div>
        </div>

        {/* Objective */}
        {projectData.objective && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
              <Target className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-muted-foreground mb-1">Success Objective</p>
              <p className="text-sm">{projectData.objective}</p>
            </div>
          </div>
        )}

        {/* Description */}
        {projectData.description && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-muted-foreground mb-1">Description</p>
              <p className="text-sm text-muted-foreground">{projectData.description}</p>
            </div>
          </div>
        )}

        {/* Estimated Hours */}
        {projectData.estimated_hours && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
              <Clock className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-muted-foreground mb-1">Estimated Time</p>
              <p className="text-sm">{projectData.estimated_hours} hours</p>
            </div>
          </div>
        )}

        {/* Due Date */}
        {projectData.due_date && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
              <Calendar className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-muted-foreground mb-1">Due Date</p>
              <p className="text-sm">
                {new Date(projectData.due_date).toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric'
                })}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Workstreams Review */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium flex items-center gap-2">
          <Layers className="w-4 h-4 text-muted-foreground" />
          Workstreams ({workstreamCount})
        </h3>
        
        <div className="space-y-2">
          {projectData.workstreams && projectData.workstreams.length > 0 ? (
            projectData.workstreams.map((ws, index) => (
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
              </div>
            ))
          ) : (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-card border border-border/50">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">General</span>
                  <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${CATEGORY_COLORS['admin']}`}>
                    {CATEGORY_LABELS['admin']}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Default workstream for general tasks
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* What Happens Next */}
      <div className="p-4 rounded-lg bg-muted/20 border border-border/50">
        <h4 className="text-sm font-medium mb-2">What Happens Next?</h4>
        <ul className="space-y-2 text-xs text-muted-foreground">
          <li className="flex items-start gap-2">
            <span className="text-accent mt-0.5">1.</span>
            <span>Your project will be created with the configured workstreams</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-accent mt-0.5">2.</span>
            <span>You'll return to your project list where you can see all your projects</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-accent mt-0.5">3.</span>
            <span>Sessions are created during your daily planning workflow, not here</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-accent mt-0.5">4.</span>
            <span>Time tracking happens automatically when you log sessions to workstreams</span>
          </li>
        </ul>
      </div>

      {/* Submitting State */}
      {isSubmitting && (
        <div className="flex items-center justify-center p-8">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 animate-spin rounded-full border-2 border-accent/30 border-t-accent" />
            <p className="text-sm text-muted-foreground">Creating your project...</p>
          </div>
        </div>
      )}
    </div>
  );
};