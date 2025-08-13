/**
 * Projects Page
 * 
 * Main projects dashboard using V2 hierarchical project architecture.
 * Clean, fast, and focused on the parent project → workstream model.
 */

"use client";

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { HierarchicalProjectList } from '@/components/projects/HierarchicalProjectList';
import { ProjectWizardEnhanced } from '@/components/projects/creation/ProjectWizardEnhanced';
import { ProjectDetailModal } from '@/components/projects/ProjectDetailModal';
import { useCleanProjects } from '@/hooks/projects/useCleanProjects';
import { ParentProject } from '@/types/clean-projects';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Search, 
  Sparkles,
  RefreshCw
} from 'lucide-react';


export default function ProjectsPage() {
  // V2 projects hook - single source of truth
  const {
    parentProjects,
    loading,
    error,
    refreshProjects
  } = useCleanProjects();

  // URL search params for auto-opening wizard
  const searchParams = useSearchParams();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ParentProject | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  
  // Auto-open wizard if redirected from /new page
  useEffect(() => {
    if (searchParams?.get('create') === 'true') {
      setIsWizardOpen(true);
    }
  }, [searchParams]);

  // Handle search - TODO: Implement search filtering
  const handleSearch = (query: string) => {
    setSearchQuery(query);
    // TODO: Implement client-side filtering based on search query
  };

  // Handle project selection
  const handleProjectSelect = (project: ParentProject) => {
    setSelectedProject(project);
    setIsDetailModalOpen(true);
  };

  // Handle project editing
  const handleProjectEdit = (project: ParentProject) => {
    console.log('Edit project:', project);
    // TODO: Open edit modal or wizard in edit mode
  };

  // Handle project deletion
  const handleProjectDelete = (project: ParentProject) => {
    console.log('Delete project:', project);
    // TODO: Implement project archival
  };
  

  // Handle wizard success
  const handleWizardSuccess = (projectId: string) => {
    console.log('Project created successfully:', projectId);
    refreshProjects();
    setIsWizardOpen(false);
  };

  // Handle project detail modal close
  const handleDetailModalClose = () => {
    setIsDetailModalOpen(false);
    setSelectedProject(null);
  };

  // Calculate stats from V2 data
  const activeProjects = parentProjects.filter(p => p.status === 'active').length;
  const totalHoursThisWeek = parentProjects.reduce((sum, p) => sum + (p.rollup?.hours_this_week || 0), 0);
  const totalSessions = parentProjects.reduce((sum, p) => sum + (p.rollup?.total_sessions || 0), 0);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border/50 bg-card/50 backdrop-blur">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold text-foreground">Projects</h1>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span>{activeProjects} active projects</span>
                <span>•</span>
                <span>{totalHoursThisWeek.toFixed(1)}h this week</span>
                <span>•</span>
                <span>{totalSessions} total sessions</span>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={refreshProjects}
                disabled={loading}
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              
              <Button
                size="sm"
                onClick={() => setIsWizardOpen(true)}
                className="gap-2 bg-accent hover:bg-accent/90 text-accent-foreground"
              >
                <Sparkles className="w-4 h-4" />
                Create Project
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="container mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          {/* Search */}
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
          </div>
        </div>

        {/* Projects List */}
        <HierarchicalProjectList
          parentProjects={parentProjects}
          loading={loading}
          error={error}
          onProjectSelect={handleProjectSelect}
          onProjectEdit={handleProjectEdit}
          onProjectDelete={handleProjectDelete}
          onCreateProject={() => setIsWizardOpen(true)}
        />

        {/* Project Creation Wizard */}
        <ProjectWizardEnhanced
          isOpen={isWizardOpen}
          onClose={() => setIsWizardOpen(false)}
          onSuccess={handleWizardSuccess}
        />

        {/* Project Detail Modal */}
        {selectedProject && (
          <ProjectDetailModal
            project={selectedProject}
            isOpen={isDetailModalOpen}
            onClose={handleDetailModalClose}
            onEdit={() => handleProjectEdit(selectedProject)}
            onUpdate={() => refreshProjects()}
          />
        )}
      </div>
    </div>
  );
}