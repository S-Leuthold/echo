/**
 * CleanProjectWizard Component
 * 
 * Streamlined 3-step project creation wizard replacing the complex AI conversation.
 * Fast, reliable, and user-friendly with smart defaults.
 */

"use client";

import React, { useState, useCallback, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { 
  ChevronRight,
  ChevronLeft,
  Sparkles,
  FolderPlus,
  Check
} from 'lucide-react';

// Import step components
import { ProjectBasicsStep } from './wizard-steps/ProjectBasicsStep';
import { WorkstreamSetupStep } from './wizard-steps/WorkstreamSetupStep';
import { ReviewAndCreateStep } from './wizard-steps/ReviewAndCreateStep';

// Import types and hooks
import { 
  ProjectCreateRequest, 
  WorkstreamCreate,
  ProjectCategory 
} from '@/types/clean-projects';
import { useCleanProjectWizard } from '@/hooks/projects/useCleanProjectWizard';

interface CleanProjectWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (projectId: string) => void;
}

export const CleanProjectWizard: React.FC<CleanProjectWizardProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  // Wizard state management
  const {
    currentStep,
    projectData,
    validation,
    isSubmitting,
    error,
    setCurrentStep,
    updateProjectData,
    validateStep,
    createProject,
    resetWizard
  } = useCleanProjectWizard();

  // Handle step navigation
  const handleNext = useCallback(() => {
    if (validateStep(currentStep)) {
      setCurrentStep(Math.min(currentStep + 1, 3) as 1 | 2 | 3);
    }
  }, [currentStep, validateStep, setCurrentStep]);

  const handleBack = useCallback(() => {
    setCurrentStep(Math.max(currentStep - 1, 1) as 1 | 2 | 3);
  }, [currentStep, setCurrentStep]);

  // Handle skip to create (power users)
  const handleSkipToCreate = useCallback(() => {
    if (validateStep(1)) {
      setCurrentStep(3);
    }
  }, [validateStep, setCurrentStep]);

  // Handle project creation
  const handleCreateProject = useCallback(async () => {
    try {
      const projectId = await createProject();
      if (projectId) {
        onSuccess?.(projectId);
        onClose();
        resetWizard();
      }
    } catch (err) {
      console.error('Project creation failed:', err);
    }
  }, [createProject, onSuccess, onClose, resetWizard]);

  // Handle close with confirmation if data exists
  const handleClose = useCallback(() => {
    if (projectData.name && !isSubmitting) {
      const confirmClose = window.confirm('You have unsaved changes. Are you sure you want to close?');
      if (!confirmClose) return;
    }
    onClose();
    resetWizard();
  }, [projectData.name, isSubmitting, onClose, resetWizard]);
  
  // Keyboard navigation support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      
      // Ctrl/Cmd + Enter to proceed to next step or create
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (currentStep < 3 && validateStep(currentStep)) {
          handleNext();
        } else if (currentStep === 3) {
          handleCreateProject();
        }
      }
      
      // Escape to close (with confirmation)
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentStep, validateStep, handleNext, handleCreateProject, handleClose]);

  // Progress indicator component
  const ProgressIndicator = () => (
    <div className="flex items-center gap-2">
      {[1, 2, 3].map((step) => (
        <div
          key={step}
          className={`
            w-2 h-2 rounded-full transition-all duration-300
            ${step === currentStep 
              ? 'w-8 bg-accent' 
              : step < currentStep 
                ? 'bg-accent/60' 
                : 'bg-muted'
            }
          `}
        />
      ))}
    </div>
  );

  // Get step title
  const getStepTitle = () => {
    switch (currentStep) {
      case 1: return 'Project Basics';
      case 2: return 'Add Workstreams';
      case 3: return 'Review & Create';
      default: return '';
    }
  };

  // Get step description
  const getStepDescription = () => {
    switch (currentStep) {
      case 1: return 'What are you working on?';
      case 2: return 'Organize your work into focused streams (optional)';
      case 3: return 'Review your project and create it';
      default: return '';
    }
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="w-[90vw] max-w-none max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <DialogHeader className="flex-shrink-0 space-y-4 pb-4 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
              <FolderPlus className="w-5 h-5 text-accent" />
            </div>
            <div>
              <DialogTitle className="text-xl font-semibold">
                {getStepTitle()}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {getStepDescription()}
              </DialogDescription>
            </div>
          </div>
          
          {/* Progress Indicator */}
          <div className="flex items-center justify-between">
            <ProgressIndicator />
            <span className="text-xs text-muted-foreground">
              Step {currentStep} of 3
            </span>
          </div>
        </DialogHeader>

        {/* Error Display */}
        {error && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm animate-in slide-in-from-top-2">
            {error}
          </div>
        )}

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {currentStep === 1 && (
            <ProjectBasicsStep
              data={projectData}
              validation={validation}
              onChange={updateProjectData}
            />
          )}
          
          {currentStep === 2 && (
            <WorkstreamSetupStep
              workstreams={projectData.workstreams || []}
              onChange={(workstreams) => updateProjectData({ workstreams })}
            />
          )}
          
          {currentStep === 3 && (
            <ReviewAndCreateStep
              projectData={projectData}
              isSubmitting={isSubmitting}
            />
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex-shrink-0 flex items-center justify-between p-6 border-t border-border/50 bg-card/30">
          <div className="flex items-center gap-2">
            {currentStep > 1 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBack}
                disabled={isSubmitting}
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Back
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {currentStep === 1 && projectData.name && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSkipToCreate}
                className="text-muted-foreground"
              >
                Skip to Create
              </Button>
            )}
            
            {currentStep < 3 ? (
              <>
                {currentStep === 2 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleNext}
                    className="text-muted-foreground"
                  >
                    Skip Workstreams
                  </Button>
                )}
                <Button
                  onClick={handleNext}
                  disabled={!validateStep(currentStep)}
                  className="bg-accent hover:bg-accent/90 text-accent-foreground gap-2"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </>
            ) : (
              <Button
                onClick={handleCreateProject}
                disabled={isSubmitting || !validateStep(3)}
                className="bg-accent hover:bg-accent/90 text-accent-foreground gap-2 min-w-[140px]"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 animate-spin rounded-full border-2 border-accent-foreground/30 border-t-accent-foreground" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Create Project
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};