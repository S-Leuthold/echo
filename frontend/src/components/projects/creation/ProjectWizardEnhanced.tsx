/**
 * ProjectWizardEnhanced - AI-Enhanced Project Creation
 * Clean implementation with AI enhancement capabilities
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAIEnhancer } from '@/hooks/projects/useAIEnhancer';
import { ServiceHealthMonitor } from '@/components/projects/monitoring/ServiceHealthMonitor';
import { ProjectCreationErrorBoundary, ProjectDraftUtils } from './ProjectCreationErrorBoundary';
import { WorkstreamSuggestions } from './WorkstreamSuggestions';
import { 
  Loader2, Plus, Sparkles, Trash2, Brain, Folder, FileText, Cog
} from 'lucide-react';

// Simple debounce utility
function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

interface WorkstreamData {
  id: string;
  name: string;
  objective: string;
  notes: string;
  status: string;
}

interface ProjectWizardEnhancedProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (projectId: string) => void;
}

export const ProjectWizardEnhanced: React.FC<ProjectWizardEnhancedProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  // Form state
  const [projectName, setProjectName] = useState('');
  const [centralQuestion, setCentralQuestion] = useState('');
  const [whyItMatters, setWhyItMatters] = useState('');
  const [workstreams, setWorkstreams] = useState<WorkstreamData[]>([
    {
      id: 'default-general',
      name: 'General',
      objective: 'Admin tasks, bits and bobs, etc.',
      notes: '',
      status: 'ongoing'
    }
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAddWorkstream, setShowAddWorkstream] = useState(false);
  const [showWorkstreamSuggestions, setShowWorkstreamSuggestions] = useState(false);
  const [newWorkstream, setNewWorkstream] = useState<Omit<WorkstreamData, 'id'>>({
    name: '',
    objective: '',
    notes: '',
    status: 'planned'
  });
  
  // AI Enhancement state (simplified to single style)
  const aiEnhancer = useAIEnhancer();
  
  // Workstream management functions
  const openAddWorkstream = () => {
    setShowAddWorkstream(true);
  };

  const saveWorkstream = () => {
    if (!newWorkstream.name.trim()) return;
    
    const workstreamToAdd: WorkstreamData = {
      id: Date.now().toString(),
      name: newWorkstream.name.trim(),
      objective: newWorkstream.objective.trim(),
      notes: newWorkstream.notes.trim(),
      status: newWorkstream.status
    };
    
    setWorkstreams([...workstreams, workstreamToAdd]);
    setNewWorkstream({ name: '', objective: '', notes: '', status: 'planned' });
    setShowAddWorkstream(false);
  };

  const cancelAddWorkstream = () => {
    setNewWorkstream({ name: '', objective: '', notes: '', status: 'planned' });
    setShowAddWorkstream(false);
  };

  const removeWorkstream = (id: string) => {
    setWorkstreams(workstreams.filter(w => w.id !== id));
  };

  const addWorkstreamFromSuggestion = (workstreamData: Omit<WorkstreamData, 'id'>) => {
    const workstreamToAdd: WorkstreamData = {
      id: `suggested-${Date.now()}`,
      name: workstreamData.name,
      objective: workstreamData.objective,
      notes: workstreamData.notes,
      status: workstreamData.status
    };
    
    setWorkstreams(prev => [...prev, workstreamToAdd]);
  };

  // AI Enhancement functions
  const handleEnhanceProject = async () => {
    if (!projectName.trim() || !centralQuestion.trim()) {
      setError('Please fill in project name and central focus before enhancing');
      return;
    }

    const projectData = {
      projectName: projectName.trim(),
      centralQuestion: centralQuestion.trim(),
      whyItMatters: whyItMatters.trim(),
      workstreams: workstreams.map(ws => ({
        name: ws.name,
        objective: ws.objective,
        status: ws.status
      }))
    };

    await aiEnhancer.enhanceProject(projectData); // Uses default casual-crisp style
  };

  // Get AI-enhanced project summary for preview
  const getEnhancedProjectSummary = () => {
    const enhancedSummary = aiEnhancer.getFieldContent('summary');
    return enhancedSummary || null;
  };

  // Auto-enhance project as user types (properly debounced)
  useEffect(() => {
    // Only trigger if we have meaningful content
    if (!projectName.trim() || !centralQuestion.trim() || centralQuestion.trim().length < 10) {
      return;
    }

    const timer = setTimeout(async () => {
      const projectData = {
        projectName: projectName.trim(),
        centralQuestion: centralQuestion.trim(),
        whyItMatters: whyItMatters.trim(),
        workstreams: workstreams.map(ws => ({
          name: ws.name,
          objective: ws.objective,
          status: ws.status
        }))
      };
      await aiEnhancer.enhanceProject(projectData); // Uses default casual-crisp style
    }, 3000); // 3 second debounce

    return () => clearTimeout(timer);
  }, [projectName, centralQuestion, whyItMatters]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!projectName.trim()) {
      setError('Project name is required');
      return;
    }

    if (!centralQuestion.trim()) {
      setError('Central question/focus is required');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Prepare workstreams data for API
      const workstreamsData = workstreams.filter(w => w.name.trim()).map(w => ({
        name: w.name.trim(),
        category: 'admin' as const, // Default for now, could be enhanced later
        description: w.objective.trim() || `${w.name} workstream`
      }));

      const response = await fetch('http://localhost:8000/v2/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: projectName.trim(),
          objective: centralQuestion.trim(),
          description: whyItMatters.trim() ? 
            `Project Focus: ${centralQuestion.trim()}\n\nWhy It Matters: ${whyItMatters.trim()}` :
            `Project Focus: ${centralQuestion.trim()}`,
          ai_summary: getEnhancedProjectSummary(), // Include the AI-generated summary
          workstreams: workstreamsData.length > 0 ? workstreamsData : undefined
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to create project: ${response.status}`);
      }

      const project = await response.json();
      
      // Reset form
      setProjectName('');
      setCentralQuestion('');
      setWhyItMatters('');
      setWorkstreams([{
        id: 'default-general',
        name: 'General',
        objective: 'Admin tasks, bits and bobs, etc.',
        notes: '',
        status: 'ongoing'
      }]);
      
      onSuccess?.(project.id);
      onClose();
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setProjectName('');
      setCentralQuestion('');
      setWhyItMatters('');
      setWorkstreams([{
        id: 'default-general',
        name: 'General',
        objective: 'Admin tasks, bits and bobs, etc.',
        notes: '',
        status: 'ongoing'
      }]);
      setError(null);
      setShowAddWorkstream(false);
      setShowWorkstreamSuggestions(false);
      setNewWorkstream({ name: '', objective: '', notes: '', status: 'planned' });
      onClose();
    }
  };

  // Get current project data for error boundary
  const getCurrentProjectData = useCallback(() => ({
    projectName,
    centralQuestion,
    whyItMatters,
    workstreams,
  }), [projectName, centralQuestion, whyItMatters, workstreams]);

  // Handle draft saving
  const handleSaveDraft = useCallback((data: Record<string, any>) => {
    ProjectDraftUtils.saveCurrentDraft(data);
  }, []);

  // Handle retry from error boundary
  const handleRetry = useCallback(() => {
    // Reset error state if any
    setError(null);
    // Try to refresh any pending AI enhancements
    if (aiEnhancer.canRetryEnhancement()) {
      // Retry the last enhancement
      const projectData = getCurrentProjectData();
      aiEnhancer.enhanceProject(projectData);
    }
  }, [aiEnhancer, getCurrentProjectData]);

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="w-[70vw] max-w-[70vw] h-[80vh] max-h-[80vh] overflow-hidden flex flex-col" style={{ width: '70vw', maxWidth: '70vw', height: '80vh', maxHeight: '80vh' }}>
        <DialogTitle className="sr-only">Create New Project</DialogTitle>
        <DialogDescription className="sr-only">
          Create a new project with AI-enhanced descriptions and intelligent workstream suggestions
        </DialogDescription>
        
        <ProjectCreationErrorBoundary
          projectData={getCurrentProjectData()}
          onSaveDraft={handleSaveDraft}
          onRetry={handleRetry}
          onGoBack={onClose}
        >
          {/* Service Health Monitor */}
          <div className="mb-4">
            <ServiceHealthMonitor 
              compact={true}
              showAlerts={true}
              showMetrics={false}
              className="border-b pb-3"
            />
          </div>
        
        <div className="flex flex-1 gap-6 overflow-hidden">
          {/* Left Column - Form */}
          <div className="flex-1 overflow-y-auto px-4">
            <form onSubmit={handleSubmit} className="space-y-8">
              {/* Instructions/Header */}
              <div className="border-b border-border pb-4">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles className="w-5 h-5 text-accent" />
                  <h3 className="text-lg font-semibold">Create New Project</h3>
                </div>
              </div>


              {/* AI Enhancement Status */}
              {(aiEnhancer.enhancerState.streamingState.phase === 'thinking' || aiEnhancer.enhancerState.streamingState.phase === 'drafting') && (
                <div className="bg-muted/30 rounded-lg p-4 space-y-3">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                    <span className="text-sm font-medium">
                      AI is {aiEnhancer.enhancerState.streamingState.phase === 'thinking' ? 'thinking' : 'writing'}...
                    </span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5">
                    <div 
                      className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
                      style={{ width: `${aiEnhancer.enhancerState.streamingState.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Core Project Questions */}
              <div className="space-y-8">
                <div className="pb-4 border-b">
                  <Label htmlFor="projectName" className="text-base font-medium">
                    Name your project
                  </Label>
                  <Input
                    id="projectName"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder=""
                    disabled={isSubmitting}
                    className="mt-2"
                  />
                </div>

                <div className="pb-4 border-b">
                  <Label htmlFor="centralQuestion" className="text-base font-medium">
                    What is the central question or focus of this project?
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1 mb-2">
                    Describe the main research question, goal, or focus in 2-3 sentences.
                  </p>
                  <Textarea
                    id="centralQuestion"
                    value={centralQuestion}
                    onChange={(e) => setCentralQuestion(e.target.value)}
                    placeholder=""
                    disabled={isSubmitting}
                    rows={4}
                    className="resize-none"
                  />
                </div>

                <div className="pb-4 border-b">
                  <Label htmlFor="whyItMatters" className="text-base font-medium">
                    Why does this matter?
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1 mb-2">
                    What impact will this project have? Who will benefit and why is it important?
                  </p>
                  <Textarea
                    id="whyItMatters"
                    value={whyItMatters}
                    onChange={(e) => setWhyItMatters(e.target.value)}
                    placeholder=""
                    disabled={isSubmitting}
                    rows={3}
                    className="resize-none"
                  />
                </div>
              </div>

              {/* Workstreams Section */}
              <div className="space-y-4">
                <div>
                  <Label className="text-base font-medium">Define workstreams</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Break your project into logical work areas. Each workstream will track separate activities.
                  </p>
                </div>

                {workstreams.map((workstream) => (
                  <div 
                    key={workstream.id} 
                    className="border rounded-lg p-3 bg-card group hover:bg-muted/10 transition-colors relative"
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeWorkstream(workstream.id)}
                      disabled={isSubmitting}
                      className="opacity-0 group-hover:opacity-100 transition-opacity absolute top-2 right-2 h-6 w-6 p-0"
                    >
                      <Trash2 className="w-3 h-3 text-destructive" />
                    </Button>
                    
                    <div className="pr-8">
                      <div className="flex items-start justify-between mb-1">
                        <div className="font-medium text-base">
                          {workstream.name}
                        </div>
                        <span className="text-xs text-muted-foreground capitalize ml-4 flex-shrink-0">
                          {workstream.status === 'ongoing' ? 'Ongoing' : workstream.status}
                        </span>
                      </div>
                      
                      {workstream.objective && (
                        <div className="text-sm text-muted-foreground">
                          {workstream.objective}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                
                <div className="flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setShowWorkstreamSuggestions(true)}
                    disabled={isSubmitting || !projectName.trim() || !centralQuestion.trim()}
                    className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors disabled:text-muted-foreground/50 disabled:cursor-not-allowed"
                  >
                    <Brain className="w-4 h-4" />
                    Suggest Workstreams
                  </button>
                  
                  <button
                    type="button"
                    onClick={openAddWorkstream}
                    disabled={isSubmitting}
                    className="flex items-center gap-1 text-sm text-accent hover:text-accent/80 transition-colors disabled:text-muted-foreground disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" />
                    Add Workstream
                  </button>
                </div>
              </div>

              {/* Workstream Suggestions */}
              <WorkstreamSuggestions
                projectName={projectName}
                centralQuestion={centralQuestion}
                whyItMatters={whyItMatters}
                existingWorkstreams={workstreams}
                onAddWorkstream={addWorkstreamFromSuggestion}
                isVisible={showWorkstreamSuggestions}
                onClose={() => setShowWorkstreamSuggestions(false)}
              />

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

            </form>
          </div>

          {/* Right Column - Preview/Info */}
          <div className="w-[42.5%] bg-muted/30 rounded-lg p-6 overflow-y-auto flex flex-col">
            <div className="flex-1">
              {!projectName && !centralQuestion ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <Brain className="w-12 h-12 text-muted-foreground/50 mb-4" />
                  <h3 className="font-semibold text-lg text-muted-foreground mb-2">Project Summary</h3>
                  <p className="text-sm text-muted-foreground">
                    Fill in project name and focus, then click "Update Preview" for an AI-enhanced summary
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-lg">Project Summary</h3>
                    {getEnhancedProjectSummary() && (
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-3 h-3 text-accent" />
                        <span className="text-xs text-muted-foreground">AI Enhanced</span>
                      </div>
                    )}
                  </div>
                  
                  <div className="space-y-4">
                    {projectName && (
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">Project Name</label>
                        <p className="text-sm font-medium">
                          {projectName}
                        </p>
                      </div>
                    )}
                    
                    {/* Enhanced Project Summary with Streaming */}
                    {(() => {
                      const enhancedSummary = getEnhancedProjectSummary();
                      const streamingState = aiEnhancer.enhancerState.streamingState;
                      const partialContent = streamingState.partialContent.get('summary') || '';
                      
                      if (streamingState.phase === 'thinking' || streamingState.phase === 'drafting') {
                        return (
                          <div>
                            <label className="text-sm font-medium text-muted-foreground">
                              Summary {streamingState.phase === 'thinking' ? '(AI thinking...)' : '(AI writing...)'}
                            </label>
                            <div className="text-sm leading-relaxed">
                              {partialContent && (
                                <p className="text-foreground animate-pulse">
                                  {partialContent}
                                  <span className="inline-block w-2 h-4 bg-accent ml-1 animate-pulse"></span>
                                </p>
                              )}
                              {!partialContent && centralQuestion && (
                                <div className="text-muted-foreground space-y-2">
                                  <p><strong>Focus:</strong> {centralQuestion}</p>
                                  {whyItMatters && (
                                    <p><strong>Why it matters:</strong> {whyItMatters}</p>
                                  )}
                                  <p className="text-xs text-muted-foreground/70 italic animate-pulse">
                                    AI is {streamingState.phase}...
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      } else if (enhancedSummary) {
                        return (
                          <div>
                            <label className="text-sm font-medium text-muted-foreground">Summary</label>
                            <p className="text-sm leading-relaxed">
                              {enhancedSummary}
                            </p>
                          </div>
                        );
                      } else if (centralQuestion || whyItMatters) {
                        return (
                          <div>
                            <label className="text-sm font-medium text-muted-foreground">Summary</label>
                            <div className="text-sm text-muted-foreground space-y-2">
                              {centralQuestion && (
                                <p><strong>Focus:</strong> {centralQuestion}</p>
                              )}
                              {whyItMatters && (
                                <p><strong>Why it matters:</strong> {whyItMatters}</p>
                              )}
                              <p className="text-xs text-muted-foreground/70 italic">
                                AI will enhance this automatically as you type...
                              </p>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    })()}

                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Project Structure</label>
                      <div className="mt-2 space-y-1 text-sm">
                        {/* Parent Project */}
                        <div className="flex items-center gap-2">
                          <Folder className="w-4 h-4 text-accent" />
                          <span className="font-medium">{projectName || 'Untitled Project'}</span>
                        </div>
                        
                        {/* Workstreams */}
                        {workstreams.length > 0 ? (
                          workstreams.map((workstream, index) => {
                            const isLast = index === workstreams.length - 1;
                            return (
                              <div key={workstream.id} className="flex items-start gap-2 ml-2">
                                <div className="flex flex-col items-center mt-2">
                                  <div className="text-muted-foreground/30 text-xs leading-none">
                                    {isLast ? '└─' : '├─'}
                                  </div>
                                </div>
                                <FileText className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <div className="font-medium">
                                    {workstream.name || `Workstream ${index + 1}`}
                                  </div>
                                  {workstream.objective && (
                                    <div className="text-muted-foreground text-xs mt-1 break-words">
                                      {workstream.objective}
                                    </div>
                                  )}
                                  <div className="text-xs text-muted-foreground/70 capitalize">
                                    Status: {workstream.status === 'ongoing' ? 'Ongoing' : workstream.status}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="flex items-center gap-2 ml-2 text-muted-foreground">
                            <div className="text-muted-foreground/30 text-xs">└─</div>
                            <Cog className="w-4 h-4 text-muted-foreground/50" />
                            <span className="text-xs">Default "General" workstream will be created</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {/* Action Buttons */}
            <div className="flex justify-end gap-2 pt-4 border-t border-muted-foreground/20 mt-4">
              <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} onClick={handleSubmit}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Create Project'
                )}
              </Button>
            </div>
          </div>
        </div>
        </ProjectCreationErrorBoundary>
      </DialogContent>

      {/* Add Workstream Modal */}
      <Dialog open={showAddWorkstream} onOpenChange={setShowAddWorkstream}>
        <DialogContent className="w-[600px] max-w-[600px]" style={{ 
          position: 'fixed',
          left: '35vw',
          top: '60%',
          transform: 'translateY(-50%)',
          margin: 0
        }}>
          <DialogTitle>Add New Workstream</DialogTitle>
          <DialogDescription>
            Define a new work area for this project
          </DialogDescription>
          
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-medium">Name *</Label>
                <Input
                  value={newWorkstream.name}
                  onChange={(e) => setNewWorkstream(prev => ({ ...prev, name: e.target.value }))}
                  placeholder=""
                  className="mt-1"
                />
              </div>

              <div>
                <Label className="text-sm font-medium">Objective</Label>
                <Textarea
                  value={newWorkstream.objective}
                  onChange={(e) => setNewWorkstream(prev => ({ ...prev, objective: e.target.value }))}
                  placeholder=""
                  rows={2}
                  className="resize-none mt-1"
                />
              </div>

              <div>
                <Label className="text-sm font-medium">Status</Label>
                <Select 
                  value={newWorkstream.status} 
                  onValueChange={(value) => setNewWorkstream(prev => ({ ...prev, status: value }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="planned">Planned</SelectItem>
                    <SelectItem value="ongoing">Ongoing</SelectItem>
                    <SelectItem value="paused">Paused</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button 
                type="button" 
                variant="outline"
                onClick={cancelAddWorkstream}
              >
                Cancel
              </Button>
              <Button 
                type="button"
                onClick={saveWorkstream}
                disabled={!newWorkstream.name.trim()}
              >
                Add Workstream
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
};

export default ProjectWizardEnhanced;