/**
 * CompactProjectCard Component
 * 
 * Recreates the original beloved V1 card design for V2 parent projects.
 * Shows hours per week, sessions, and activity in a compact horizontal layout.
 */

import { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ActivitySparkline } from '../visualization/ActivitySparkline';
import { 
  Clock, 
  Calendar, 
  Edit,
  Trash2,
  Zap,
  Target,
  Users,
  Activity,
  Layers,
  CheckCircle,
  Circle,
  Play,
  Plus
} from 'lucide-react';
import { ParentProject } from '@/types/clean-projects';

// Format date for display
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

// Generate mock weekly activity data for V2 projects
const generateMockWeeklyActivity = (hoursThisWeek: number): number[] => {
  // Generate 8 weeks of activity (last 8 weeks including current)
  const weeks = [];
  for (let i = 7; i >= 0; i--) {
    if (i === 0) {
      // Current week - use actual hours
      weeks.push(hoursThisWeek);
    } else {
      // Past weeks - generate realistic variation
      const baseHours = hoursThisWeek * (0.7 + Math.random() * 0.6); // 70-130% of current
      weeks.push(Math.max(0, baseHours + (Math.random() - 0.5) * 4)); // ±2 hours variation
    }
  }
  return weeks;
};

export interface CompactProjectCardProps {
  project: ParentProject;
  onSelect?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  showActions?: boolean;
}

export const CompactProjectCard: React.FC<CompactProjectCardProps> = ({
  project,
  onSelect,
  onEdit,
  onDelete,
  showActions = true
}) => {
  // Memoized calculations
  const projectAge = useMemo(() => {
    return formatProjectAge(project.created_at);
  }, [project.created_at]);

  const hoursThisWeek = project.rollup?.hours_this_week || 0;
  const totalHours = project.rollup?.total_hours || 0;
  const totalSessions = project.rollup?.total_sessions || 0;
  const sessionsThisWeek = project.rollup?.sessions_this_week || 0;
  const workstreamCount = project.workstreams?.length || 0;
  
  // Workstream analysis
  const workstreamStats = useMemo(() => {
    if (!project.workstreams || project.workstreams.length === 0) {
      return { active: 0, paused: 0, completed: 0, categories: [] };
    }
    
    const stats = project.workstreams.reduce(
      (acc, ws) => {
        acc[ws.status] = (acc[ws.status] || 0) + 1;
        if (ws.category && !acc.categories.includes(ws.category)) {
          acc.categories.push(ws.category);
        }
        return acc;
      },
      { active: 0, paused: 0, completed: 0, categories: [] as string[] }
    );
    
    return stats;
  }, [project.workstreams]);
  

  // Generate mock weekly activity data for ActivitySparkline
  const weeklyActivityHours = useMemo(() => {
    return generateMockWeeklyActivity(hoursThisWeek);
  }, [hoursThisWeek]);

  // Create current state summary from V2 project data
  const currentState = useMemo(() => {
    if (project.objective) {
      return project.objective;
    }
    
    if (workstreamCount > 0) {
      const statusDesc = project.status === 'active' ? 'Active development' : 
                        project.status === 'paused' ? 'Paused' :
                        project.status === 'completed' ? 'Completed' : 'Archived';
      return `${statusDesc} with ${workstreamCount} workstream${workstreamCount !== 1 ? 's' : ''}.${totalHours > 0 ? ` ${Math.round(totalHours)} hours invested so far.` : ''}`;
    }
    
    return project.description || 'Project in planning phase.';
  }, [project, workstreamCount, totalHours]);

  // Status color mapping
  const statusColors = {
    active: 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400',
    paused: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400',
    completed: 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400',
    archived: 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400'
  };

  return (
    <Card 
      className="hover:shadow-md hover:border-accent/50 transition-all duration-200 cursor-pointer group border-border/30 w-full py-0"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onSelect?.();
      }}
    >
      <CardContent className="px-4 py-2 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-foreground truncate group-hover:text-accent transition-colors mb-1">
              {project.name}
            </h3>
            <div className="flex items-center gap-2">
              {/* Enhanced Workstream Indicator */}
              <div className="flex items-center gap-1">
                <Layers className="w-3 h-3 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">
                  {workstreamCount} workstream{workstreamCount !== 1 ? 's' : ''}
                </span>
              </div>
            </div>
          </div>
          
        </div>

        {/* Description/Objective */}
        {project.objective && (
          <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
            {project.objective}
          </p>
        )}

        
        {/* Recent Activity */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Recent Activity</span>
          </div>
          <ActivitySparkline 
            weeklyHours={weeklyActivityHours} 
            width={120}
            height={24}
          />
        </div>

        {/* Key Metrics - matching original layout */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          {/* Time this week */}
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>{hoursThisWeek}h</span>
          </div>
          
          {/* Sessions this week */}
          <div className="flex items-center gap-1">
            <Zap className="w-3 h-3" />
            <span>{sessionsThisWeek} sessions</span>
          </div>
          
          {/* Project age */}
          <div className="flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            <span className="truncate">{projectAge}</span>
          </div>
        </div>

        {/* Current State Preview - matching original layout */}
        {currentState && (
          <div className="border-t border-border/50 pt-2 mt-2">
            <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
              <span className="font-medium">Current: </span>
              {currentState}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};