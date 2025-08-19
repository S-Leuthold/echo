/**
 * ProjectsPageClient Component
 * 
 * Client-side logic for the projects page, separated to handle useSearchParams properly.
 * This component contains all the dynamic logic that was previously in the page.tsx file.
 */

"use client";

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { HierarchicalProjectList } from './HierarchicalProjectList';
import { ProjectWizardEnhanced } from './creation/ProjectWizardEnhanced';
import { ProjectDetailModal } from './ProjectDetailModal';
import { useCleanProjects } from '@/hooks/projects/useCleanProjects';
import { ParentProject } from '@/types/clean-projects';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Search, 
  Sparkles,
  RefreshCw
} from 'lucide-react';

interface ProjectsPageClientProps {
  /** Any additional props can be added here */
}

const ProjectsPageClient: React.FC<ProjectsPageClientProps> = () => {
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
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  // Handle project selection for detail modal
  const handleProjectSelect = (project: ParentProject) => {
    setSelectedProject(project);
    setIsDetailModalOpen(true);
  };

  // Handle project creation success
  const handleProjectCreated = (projectId: string) => {
    setIsWizardOpen(false);
    refreshProjects(); // Refresh the list
  };

  // Filter projects based on search query
  const filteredProjects = (parentProjects || []).filter(project =>
    project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    project.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    false
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-6 h-6 animate-spin text-gray-500" />
        <span className="ml-2 text-gray-600">Loading projects...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="text-red-800 font-medium">Error loading projects</div>
        <div className="text-red-600 text-sm mt-1">{error}</div>
        <Button 
          onClick={refreshProjects}
          className="mt-3"
          size="sm"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Projects</h1>
          <div className="flex items-center gap-4 mt-1 text-sm text-gray-600">
            <span>{(parentProjects || []).length} active projects</span>
            <span>•</span>
            <span>0.0h this week</span>
            <span>•</span>
            <span>0 total sessions</span>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <Button
            onClick={refreshProjects}
            variant="outline"
            size="sm"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          
          <Button
            onClick={() => setIsWizardOpen(true)}
            className="bg-amber-600 hover:bg-amber-700 text-white"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            Create Project
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input
          type="text"
          placeholder="Search projects..."
          value={searchQuery}
          onChange={handleSearchChange}
          className="pl-10"
        />
      </div>

      {/* Projects List */}
      <HierarchicalProjectList
        parentProjects={filteredProjects}
        onProjectSelect={handleProjectSelect}
      />

      {/* Project Creation Wizard */}
      <ProjectWizardEnhanced
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onSuccess={handleProjectCreated}
      />

      {/* Project Detail Modal */}
      <ProjectDetailModal
        project={selectedProject}
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedProject(null);
        }}
      />
    </div>
  );
};

export default ProjectsPageClient;