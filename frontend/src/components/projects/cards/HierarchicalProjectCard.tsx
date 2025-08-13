/**
 * HierarchicalProjectCard Component
 * 
 * Displays either a parent project or workstream card with appropriate styling
 * and data based on the project type. Supports visual hierarchy indicators.
 */

import { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Clock, 
  Calendar, 
  Edit,
  Trash2,
  Target,
  Folder,
  GitBranch,
  Users,
  Activity,
  BarChart3
} from 'lucide-react';
import { ParentProject } from '@/types/clean-projects';

// Format date for display
const formatDate = (dateString: string): string => {
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
    });
  } catch {
    return 'Invalid date';
  }
};

// Format project age
const formatProjectAge = (dateString: string): string => {
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return '1 day ago';
    if (diffDays < 30) return `${diffDays} days ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} years ago`;
  } catch {
    return 'Unknown';
  }
};

// Format category for display
const formatCategory = (category?: string): string => {
  if (!category) return 'General';
  return category.charAt(0).toUpperCase() + category.slice(1);
};

export interface HierarchicalProjectCardProps {
  project: ParentProject | ParentProject['workstreams'][0];
  parentProject?: ParentProject;
  type: 'parent' | 'workstream';
  onSelect?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  showActions?: boolean;
  compact?: boolean;
}

export const HierarchicalProjectCard: React.FC<HierarchicalProjectCardProps> = ({
  project,
  parentProject,
  type,
  onSelect,
  onEdit,
  onDelete,
  showActions = true,
  compact = false
}) => {
  // Memoized calculations for performance
  const projectAge = useMemo(() => {
    return formatProjectAge(project.created_at);
  }, [project.created_at]);

  const isParent = type === 'parent';
  const parentProj = project as ParentProject;
  const hasRollup = isParent && parentProj.rollup;

  // Status color mapping
  const statusColors = {
    active: 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400',
    paused: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400',
    completed: 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400',
    archived: 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400'
  };

  return (
    <Card 
      className={`hover:shadow-md transition-all duration-200 cursor-pointer group border-border/50 ${
        isParent ? 'bg-card' : 'bg-card/50'
      }`}
      onClick={onSelect}
    >
      <CardContent className={`${compact ? 'p-3' : 'p-4'} space-y-3`}>
        {/* Header with Icon and Title */}
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            {/* Project Type Icon */}
            <div className={`flex-shrink-0 ${isParent ? 'mt-0.5' : 'mt-1'}`}>
              {isParent ? (
                <Folder className="w-5 h-5 text-accent" />
              ) : (
                <GitBranch className="w-4 h-4 text-muted-foreground" />
              )}
            </div>
            
            {/* Title and Metadata */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <h4 className={`font-medium text-foreground leading-tight ${
                    isParent ? 'text-base' : 'text-sm'
                  }`}>
                    {project.name}
                  </h4>
                  
                  {/* Parent context for workstreams */}
                  {!isParent && parentProject && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      in {parentProject.name}
                    </p>
                  )}
                </div>
                
                {/* Status Badge */}
                <Badge 
                  variant="secondary" 
                  className={`${statusColors[project.status]} text-xs font-medium`}
                >
                  {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
                </Badge>
              </div>
              
              {/* Category for workstreams */}
              {!isParent && project.category && (
                <div className="flex items-center gap-1 mt-1">
                  <span className="text-xs text-muted-foreground">
                    {formatCategory(project.category)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Objective/Description */}
        {project.objective && (
          <div className="space-y-1">
            <p className={`text-muted-foreground leading-relaxed ${
              isParent ? 'text-sm' : 'text-xs'
            }`}>
              {project.objective}
            </p>
          </div>
        )}

        {/* Metrics Section */}
        <div className="space-y-2">
          {/* Parent Project Metrics (Rollup) */}
          {isParent && hasRollup && (
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Users className="w-3 h-3" />
                <span>{parentProj.workstreams?.length || 0} workstreams</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>{parentProj.rollup.hours_this_week}h this week</span>
              </div>
              <div className="flex items-center gap-1">
                <Activity className="w-3 h-3" />
                <span>{parentProj.rollup.total_sessions} sessions</span>
              </div>
            </div>
          )}

          {/* Individual Project Metrics */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {/* Estimated Hours */}
              {project.estimated_hours && (
                <div className="flex items-center gap-1">
                  <Target className="w-3 h-3" />
                  <span>{project.estimated_hours}h estimated</span>
                </div>
              )}
              
              {/* Due Date */}
              {project.due_date && (
                <div className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  <span>Due {formatDate(project.due_date)}</span>
                </div>
              )}
            </div>
            
            {/* Project Age */}
            <span className="text-xs text-muted-foreground">
              {projectAge}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        {showActions && (
          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onEdit?.();
              }}
              className="h-7 w-7 p-0 hover:bg-muted"
            >
              <Edit className="w-3 h-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onDelete?.();
              }}
              className="h-7 w-7 p-0 hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};