/**
 * ProjectDetailModal Component - V2 Version
 * 
 * Simplified modal for displaying V2 ParentProject details with workstream overview.
 * Clean and focused on hierarchical project structure.
 */

"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { ParentProject } from '@/types/clean-projects';
import { useCleanProjects } from '@/hooks/projects/useCleanProjects';
import { useProjectStatusReport } from '@/hooks/intelligence/useWeeklyReports';
import { useProjectSessions, formatSessionDuration, formatSessionDate, ProjectSessionData } from '@/hooks/projects/useProjectSessions';
import { 
  useWorkstreamAnalytics,
  useWorkstreamSessions,
  useWorkstreamWeeklySummary,
  formatHours
} from '@/hooks/workstreams';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { 
  SettingsSection, 
  SettingsItem, 
  SaveIndicator, 
  ConfirmationModal,
  type SaveStatus,
  type ConfirmationType,
  type ConfirmationVariant 
} from '@/components/ui';
import { 
  X, 
  Edit,
  Calendar,
  Clock,
  Target,
  Layers,
  Activity,
  Users,
  TrendingUp,
  Settings,
  Wrench,
  Download,
  AlertTriangle,
  Trash2,
  Archive,
  Play,
  Pause,
  FileText,
  Info
} from 'lucide-react';
import { ActivityHeatmap } from './visualization/ActivityHeatmap';
import { ChartContainer, ChartConfig, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { cn } from '@/lib/utils';

// Generate activity data from real API analytics
const generateActivityData = (project: ParentProject) => {
  const data = [];
  const endDate = new Date();
  const startDate = new Date();
  startDate.setMonth(endDate.getMonth() - 4); // 4 months of data

  const addedDates = new Set(); // Track added dates to prevent duplicates

  for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
    // Only include weekdays (Monday-Friday)
    const dayOfWeek = date.getDay();
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      const dateString = date.toISOString().split('T')[0]; // YYYY-MM-DD format
      
      // Only add if we haven't seen this date before
      if (!addedDates.has(dateString)) {
        addedDates.add(dateString);
        
        // For now, show some activity on the last session date if available
        const rollup = project.rollup;
        const isLastSessionDate = rollup?.last_session_date === dateString;
        const hours = isLastSessionDate ? (rollup.hours_this_week || rollup.hours_last_week || 1) : 0;
        const sessions = isLastSessionDate ? 1 : 0;
        const intensity = hours > 0 ? Math.min(4, Math.ceil(hours / 2)) : 0;
        
        data.push({
          date: dateString,
          hours,
          sessions,
          intensity
        });
      }
    }
  }

  return data;
};

// Workstream Doughnut Chart Component using Recharts
const WorkstreamChart = ({ data, className }: { 
  data: { name: string; value: number; fill: string }[]; 
  className?: string;
}) => {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const [hoveredSlice, setHoveredSlice] = React.useState<{ name: string; value: number; percentage: number } | null>(null);
  
  const chartConfig = {
    workstreams: {
      label: "Workstreams",
    },
  } satisfies ChartConfig;

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Chart */}
      <div className="relative w-full h-48 flex items-center justify-center">
        <ChartContainer
          config={chartConfig}
          className="w-40 h-40"
        >
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              outerRadius={70}
              innerRadius={45}
              paddingAngle={2}
              dataKey="value"
              nameKey="name"
              startAngle={90}
              endAngle={450}
              onMouseEnter={(entry) => {
                const percentage = Math.round((entry.value / total) * 100);
                setHoveredSlice({ name: entry.name, value: entry.value, percentage });
              }}
              onMouseLeave={() => setHoveredSlice(null)}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        
        {/* Center text overlay */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ zIndex: 1 }}>
          <div className="text-center">
            <div className="text-lg font-semibold text-foreground">{data.length}</div>
            <div className="text-xs text-muted-foreground">streams</div>
          </div>
        </div>
      </div>
      
      {/* Hover info below chart */}
      <div className="h-8 flex items-center justify-center">
        {hoveredSlice ? (
          <div className="text-center">
            <p className="text-sm font-medium text-foreground">
              {hoveredSlice.name}
            </p>
            <p className="text-xs text-muted-foreground">
              {hoveredSlice.percentage}% ({hoveredSlice.value}h)
            </p>
          </div>
        ) : (
          <div className="text-xs text-muted-foreground">
            Hover over chart to see details
          </div>
        )}
      </div>
    </div>
  );
};

// Generate workstream data from real API data
const generateWorkstreamData = (project: ParentProject) => {
  if (!project.rollup?.workstream_breakdown) {
    return [
      { name: "No activity yet", value: 1, fill: "#94a3b8" }
    ];
  }

  const colors = ["#a8a29e", "#86796d", "#6b7c5b", "#c2915f", "#8b7355", "#7c6f64", "#a67c6a"];
  
  return Object.entries(project.rollup.workstream_breakdown).map(([name, hours], index) => ({
    name,
    value: hours,
    fill: colors[index % colors.length]
  }));
};


interface ProjectDetailModalProps {
  project: ParentProject | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit?: (project: ParentProject) => void;
  onUpdate?: () => void;
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  isOpen,
  onClose,
  onEdit,
  onUpdate
}) => {
  // Get update function from the hook
  const { updateProject, archiveProject: hookArchiveProject } = useCleanProjects();
  
  // Get intelligence data for project status reports - auto-generate when modal opens
  const projectStatusReport = useProjectStatusReport(project?.id || null, {
    autoGenerate: true  // Automatically generate report when modal opens
  });
  
  // Get all sessions for the project and its workstreams
  const workstreamIds = project?.workstreams?.map(ws => ws.id) || [];
  const projectSessions = useProjectSessions(project?.id || null, workstreamIds);
  
  const [activeTab, setActiveTab] = useState<'overview' | 'workstreams' | 'sessions' | 'settings'>('overview');
  const heatmapScrollRef = useRef<HTMLDivElement>(null);
  
  // Inline editing state
  const [editingName, setEditingName] = useState(false);
  const [editingSummary, setEditingSummary] = useState(false);
  const [tempName, setTempName] = useState('');
  const [tempSummary, setTempSummary] = useState('');
  
  // Workstream selection state
  const [selectedWorkstreamIndex, setSelectedWorkstreamIndex] = useState<number | null>(null);
  
  // Session selection state
  const [selectedSession, setSelectedSession] = useState<ProjectSessionData | null>(null);
  
  // Get selected workstream ID
  const selectedWorkstream = selectedWorkstreamIndex !== null && project?.workstreams?.[selectedWorkstreamIndex] 
    ? project.workstreams[selectedWorkstreamIndex] 
    : null;
  const selectedWorkstreamId = selectedWorkstream?.id || null;
  
  // Workstream data hooks (only active when a workstream is selected)
  const workstreamAnalytics = useWorkstreamAnalytics(selectedWorkstreamId);
  const workstreamSessions = useWorkstreamSessions(selectedWorkstreamId, { limit: 20 });
  const workstreamWeeklySummary = useWorkstreamWeeklySummary(selectedWorkstreamId, {
    autoGenerate: true  // Automatically generate report when workstream is selected
  });
  
  // Settings tab state
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  
  // Confirmation modal state
  const [confirmationModal, setConfirmationModal] = useState<{
    isOpen: boolean;
    type: 'archive' | 'delete' | null;
    title: string;
    description: string;
    action: () => Promise<void>;
  }>({ isOpen: false, type: null, title: '', description: '', action: async () => {} });

  // Initialize temp values when project changes
  useEffect(() => {
    if (project) {
      setTempName(project.name);
      // Combine objective and description into one summary
      const combinedSummary = [project.objective, project.description].filter(Boolean).join('\n\n');
      setTempSummary(combinedSummary);
    }
  }, [project]);

  // Scroll heatmap to the right (most recent activity) when modal opens
  useEffect(() => {
    if (isOpen && heatmapScrollRef.current) {
      // Small delay to ensure the heatmap has rendered
      setTimeout(() => {
        if (heatmapScrollRef.current) {
          heatmapScrollRef.current.scrollLeft = heatmapScrollRef.current.scrollWidth;
        }
      }, 100);
    }
  }, [isOpen]);

  // Auto-select first workstream when switching to workstreams tab
  useEffect(() => {
    if (activeTab === 'workstreams' && project?.workstreams && project.workstreams.length > 0) {
      // Only auto-select if nothing is currently selected
      if (selectedWorkstreamIndex === null) {
        setSelectedWorkstreamIndex(0);
      }
    }
  }, [activeTab, project?.workstreams, selectedWorkstreamIndex]);

  const handleStartEditingName = () => {
    setTempName(project?.name || '');
    setEditingName(true);
  };

  const handleStartEditingSummary = () => {
    const combinedSummary = [project?.objective, project?.description].filter(Boolean).join('\n\n');
    setTempSummary(combinedSummary);
    setEditingSummary(true);
  };

  const handleSaveNameEdit = () => {
    // TODO: In real implementation, save to backend
    console.log('Would save name:', tempName);
    // Update the project object to persist changes in UI
    if (project) {
      (project as any).name = tempName;
    }
    setEditingName(false);
  };

  const handleSaveSummaryEdit = () => {
    // TODO: In real implementation, save to backend
    console.log('Would save summary:', tempSummary);
    // Update the project object to persist changes in UI
    if (project) {
      (project as any).objective = tempSummary;
      (project as any).description = ''; // Clear description since we combined them
    }
    setEditingSummary(false);
  };

  const handleCancelEdit = () => {
    setEditingName(false);
    setEditingSummary(false);
    if (project) {
      setTempName(project.name);
      const combinedSummary = [project.objective, project.description].filter(Boolean).join('\n\n');
      setTempSummary(combinedSummary);
    }
  };

  // Debounced save for project name
  const debouncedSaveName = useMemo(
    () => {
      const saveFunction = async (name: string) => {
        if (!project || name === project.name) return;
        
        setSaveStatus('saving');
        try {
          // Use real API call
          await updateProject(project.id, { name });
          
          setSaveStatus('saved');
          setTimeout(() => setSaveStatus('idle'), 2000);
        } catch (error) {
          console.error('Failed to save name:', error);
          setSaveStatus('error');
          setTimeout(() => setSaveStatus('idle'), 3000);
        }
      };

      let timeoutId: NodeJS.Timeout;
      return (name: string) => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => saveFunction(name), 1000);
      };
    },
    [project, updateProject]
  );

  // Handle name change with debounced save
  const handleNameChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    setTempName(newName);
    
    if (newName.trim() && newName !== project?.name) {
      debouncedSaveName(newName.trim());
    }
  }, [project?.name, debouncedSaveName]);

  // Status options
  const statusOptions = [
    { value: 'active', label: 'Active', description: 'Project is actively being worked on' },
    { value: 'paused', label: 'Paused', description: 'Project is temporarily on hold' },
    { value: 'completed', label: 'Completed', description: 'Project has been finished' },
  ];

  // Handle status change
  const handleStatusChange = useCallback(async (newStatus: string) => {
    if (!project || newStatus === project.status) return;
    
    try {
      // Use real API call
      await updateProject(project.id, { status: newStatus as any });
      
      console.log(`Project status changed to ${newStatus}`);
      
    } catch (error) {
      console.error('Failed to change status:', error);
      // TODO: Show error toast
    }
  }, [project, updateProject]);

  // Handle export project (stub for now)
  const handleExportProject = useCallback(async () => {
    if (!project) return;
    
    try {
      console.log('Exporting project:', project.name);
      // TODO: Implement actual export functionality
      // This would generate 3 markdown files:
      // - Overview.md: project summary, objectives, workstream breakdown
      // - Weekly-Summary.md: time tracking, accomplishments, patterns  
      // - Session-Log.md: detailed session history and notes
      
      // For now, just log what would be exported
      console.log('Would export:');
      console.log('- Overview.md: Project summary and workstreams');
      console.log('- Weekly-Summary.md: Time tracking and patterns');
      console.log('- Session-Log.md: Detailed session history');
      
      alert('Export functionality will generate 3 markdown files (coming soon)');
    } catch (error) {
      console.error('Export failed:', error);
    }
  }, [project]);

  // Handle archive project with confirmation modal
  const handleArchiveProject = useCallback(async () => {
    if (!project) return;
    
    setConfirmationModal({
      isOpen: true,
      type: 'archive',
      title: 'Archive Project',
      description: `Archive "${project.name}"? It will be hidden from active lists but can be restored later.`,
      action: async () => {
        try {
          console.log('Archiving project:', project.name);
          await hookArchiveProject(project.id);
          onClose();
          onUpdate?.();
        } catch (error) {
          console.error('Archive failed:', error);
          throw error;
        }
      }
    });
  }, [project, hookArchiveProject, onClose, onUpdate]);

  // Handle delete project with confirmation modal
  const handleDeleteProject = useCallback(async () => {
    if (!project) return;
    
    setConfirmationModal({
      isOpen: true,
      type: 'delete',
      title: 'Delete Project',
      description: `This will permanently delete "${project.name}" and all its data. This action cannot be undone.`,
      action: async () => {
        try {
          console.log('Deleting project:', project.name);
          // TODO: Implement actual API call to delete project
          alert('Project deletion not yet implemented');
          onClose();
          onUpdate?.();
        } catch (error) {
          console.error('Delete failed:', error);
          throw error;
        }
      }
    });
  }, [project, onClose, onUpdate]);

  // Close confirmation modal
  const closeConfirmationModal = useCallback(() => {
    setConfirmationModal({ isOpen: false, type: null, title: '', description: '', action: async () => {} });
  }, []);

  if (!isOpen || !project) return null;

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const statusColors = {
    active: 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400',
    paused: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400',
    completed: 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400',
    archived: 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400'
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[70vw] max-w-[70vw] h-[80vh] max-h-[80vh] overflow-hidden flex flex-col !w-[70vw]" style={{ width: '70vw', maxWidth: '70vw', height: '80vh', maxHeight: '80vh' }}>
        {/* Header */}
        <DialogHeader className="flex-shrink-0 pb-4 border-b">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <DialogTitle className="text-xl font-semibold">
                {project.name}
              </DialogTitle>
              <div className="flex items-center gap-2 mt-1">
                <Badge className={statusColors[project.status]}>
                  {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
                </Badge>
                <span className="text-sm text-muted-foreground">
                  {project.workstreams?.length || 0} workstreams
                </span>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              {/* Edit button removed - now in project summary */}
            </div>
          </div>
          
          {/* Tabs */}
          <div className="flex items-center gap-1 mt-4">
            {[
              { id: 'overview', label: 'Overview', icon: Target },
              { id: 'workstreams', label: 'Workstreams', icon: Layers },
              { id: 'sessions', label: 'Sessions', icon: Clock },
              { id: 'settings', label: 'Settings', icon: Settings }
            ].map(tab => (
              <Button
                key={tab.id}
                variant={activeTab === tab.id ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveTab(tab.id as any)}
                className="gap-1"
              >
                <tab.icon className="w-3 h-3" />
                {tab.label}
              </Button>
            ))}
          </div>
        </DialogHeader>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Top Row - 65/35 Split */}
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                {/* Top Left - Project Summary + Recent Sessions (65%) */}
                <div className="lg:col-span-3 space-y-6">
                  {/* Project Summary */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-medium text-muted-foreground tracking-wide">PROJECT SUMMARY</h3>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={editingSummary ? handleSaveSummaryEdit : handleStartEditingSummary}
                        className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                      >
                        {editingSummary ? (
                          <>✓ Save</>
                        ) : (
                          <>
                            <Edit className="w-3 h-3 mr-1" />
                            Edit
                          </>
                        )}
                      </Button>
                    </div>
                    
                    {editingSummary ? (
                      <div className="space-y-4">
                        <div>
                          <textarea
                            value={tempSummary}
                            onChange={(e) => setTempSummary(e.target.value)}
                            className="w-full text-sm bg-transparent border border-border rounded px-3 py-2 focus:border-accent focus:outline-none resize-none"
                            rows={6}
                            placeholder="Enter project summary, objectives, and details..."
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" onClick={handleCancelEdit}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        {(tempSummary || project.objective || project.description) && (
                          <div>
                            <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                              {tempSummary || [project.objective, project.description].filter(Boolean).join('\n\n')}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* AI-Powered Weekly Status Report */}
                  <div className="border-t pt-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-medium text-muted-foreground tracking-wide">WEEKLY STATUS</h3>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {project.rollup?.hours_this_week?.toFixed(1) || 0}h this week
                        </span>
                        {projectStatusReport.generating && (
                          <div className="w-3 h-3 border border-blue-600 border-t-transparent rounded-full animate-spin" />
                        )}
                      </div>
                    </div>
                    
                    {(projectStatusReport.loading || projectStatusReport.generating) && !projectStatusReport.data && (
                      <div className="space-y-3">
                        <div className="h-4 bg-gray-200 rounded animate-pulse" />
                        <div className="h-4 bg-gray-200 rounded w-4/5 animate-pulse" />
                        <div className="h-4 bg-gray-200 rounded w-3/4 animate-pulse" />
                        <p className="text-xs text-muted-foreground mt-2">
                          {projectStatusReport.generating ? 'Generating AI-powered status report...' : 'Loading report...'}
                        </p>
                      </div>
                    )}
                    
                    {projectStatusReport.error && (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 text-yellow-800 text-sm">
                          <span className="font-medium">⚠️ Intelligence Unavailable</span>
                        </div>
                        <p className="text-yellow-700 text-xs mt-1">
                          Weekly status is temporarily unavailable.
                        </p>
                      </div>
                    )}
                    
                    {projectStatusReport.data ? (
                      <div className="prose prose-sm max-w-none">
                        <div className="space-y-4 text-sm text-foreground leading-relaxed">
                          {/* Executive Summary */}
                          <div>
                            <strong>Executive Summary:</strong> {projectStatusReport.data.executive_summary}
                          </div>
                          
                          {/* Key Accomplishments */}
                          {projectStatusReport.data.accomplishments && projectStatusReport.data.accomplishments.length > 0 && (
                            <div>
                              <strong>Key Achievements:</strong>
                              <ul className="list-disc list-inside mt-1 space-y-1">
                                {projectStatusReport.data.accomplishments.slice(0, 3).map((achievement, idx) => (
                                  <li key={idx} className="text-sm">
                                    {achievement.description || achievement.title || achievement}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          
                          {/* Next Period Priorities */}
                          {projectStatusReport.data.next_period_priorities && projectStatusReport.data.next_period_priorities.length > 0 && (
                            <div>
                              <strong>Next Period Focus:</strong>
                              <ul className="list-disc list-inside mt-1 space-y-1">
                                {projectStatusReport.data.next_period_priorities.slice(0, 3).map((priority, idx) => (
                                  <li key={idx} className="text-sm">{priority}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          
                          <div className="pt-2 border-t border-border/30 text-xs text-muted-foreground">
                            Generated: {new Date(projectStatusReport.data.generated_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Top Right - Project Info + Activity & Stats (35%) */}
                <div className="lg:col-span-2 space-y-6">
                  {/* Project Info */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-medium text-muted-foreground tracking-wide">PROJECT INFO</h3>
                    
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Status</span>
                        <Badge className={statusColors[project.status]}>
                          {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
                        </Badge>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Created</span>
                        <span className="text-foreground">{formatDate(project.created_at)}</span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Updated</span>
                        <span className="text-foreground">{formatDate(project.updated_at)}</span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Workstreams</span>
                        <span className="text-foreground">{project.workstreams?.length || 0}</span>
                      </div>
                    </div>
                  </div>

                  {/* Activity & Stats */}
                  <div className="border-t pt-6 space-y-4">
                    <h3 className="text-sm font-medium text-muted-foreground tracking-wide">ACTIVITY & STATS</h3>
                    
                    <div className="space-y-3">
                      {/* Main stat highlight */}
                      <div className="p-3 bg-accent/5 rounded-lg border border-accent/20">
                        <div className="text-center">
                          <div className="text-xl font-bold text-accent">
                            {project.rollup?.total_hours?.toFixed(1) || 0}
                          </div>
                          <div className="text-xs text-muted-foreground">Total Hours</div>
                        </div>
                      </div>
                      
                      {/* Activity metrics grid */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="text-center p-2 bg-muted/20 rounded">
                          <div className="font-medium text-foreground">
                            {project.rollup?.hours_this_week?.toFixed(1) || 0}h
                          </div>
                          <div className="text-muted-foreground">this week</div>
                        </div>
                        
                        <div className="text-center p-2 bg-muted/20 rounded">
                          <div className="font-medium text-foreground">
                            {project.rollup?.sessions_this_week || 0}
                          </div>
                          <div className="text-muted-foreground">sessions</div>
                        </div>
                        
                        <div className="text-center p-2 bg-muted/20 rounded">
                          <div className="font-medium text-foreground">
                            {project.rollup?.total_sessions || 0}
                          </div>
                          <div className="text-muted-foreground">total sessions</div>
                        </div>
                        
                        <div className="text-center p-2 bg-muted/20 rounded">
                          <div className="font-medium text-foreground">
                            {((project.rollup?.total_hours || 0) / Math.max(1, (project.rollup?.total_sessions || 1))).toFixed(1)}h
                          </div>
                          <div className="text-muted-foreground">avg/session</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Row - Activity Pattern + Workstreams (matching 65/35 split) */}
              <div className="border-t pt-6 space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                  {/* Activity Heatmap - Takes 3/5 width (65%) */}
                  <div className="lg:col-span-3 space-y-4">
                    <h3 className="text-sm font-medium text-muted-foreground tracking-wide">ACTIVITY PATTERN</h3>
                    
                    <div className="space-y-3">
                      <div ref={heatmapScrollRef} className="w-full overflow-x-auto">
                        <div className="flex justify-center min-w-fit">
                          <ActivityHeatmap 
                            dailyActivity={generateActivityData(project)}
                            showLegend={false}
                          />
                        </div>
                      </div>
                      
                      {/* Fixed Legend */}
                      <div className="flex items-center justify-start gap-2 text-xs text-muted-foreground">
                        <span>Less</span>
                        <div className="flex gap-1">
                          {([0, 1, 2, 3, 4] as const).map(intensity => (
                            <div
                              key={intensity}
                              className="rounded-sm border border-border/50"
                              style={{
                                width: 12,
                                height: 12,
                                backgroundColor: intensity === 0 ? 'transparent' : 
                                               intensity === 1 ? '#fef3c7' : 
                                               intensity === 2 ? '#fde68a' :
                                               intensity === 3 ? '#fbbf24' : '#f59e0b'
                              }}
                            />
                          ))}
                        </div>
                        <span>More</span>
                      </div>
                    </div>
                  </div>

                  {/* Workstream Breakdown - Takes 2/5 width (35%) */}
                  <div className="lg:col-span-2 space-y-4">
                    <h3 className="text-sm font-medium text-muted-foreground tracking-wide">WORKSTREAMS</h3>
                    
                    <WorkstreamChart 
                      data={generateWorkstreamData(project)}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'workstreams' && (
            <div className="space-y-6 h-full flex flex-col">
              {/* Top - Workstream Carousel */}
              <div className="space-y-4 flex-shrink-0">
                <div className="flex items-center justify-end">
                  <Button variant="outline" size="sm" className="h-6 px-2 text-xs">
                    + Add
                  </Button>
                </div>
                
                {/* Workstream Cards Carousel */}
                <div className="overflow-x-auto">
                  <div className="flex gap-4 pb-2" style={{ minWidth: 'max-content' }}>
                    {project.workstreams && project.workstreams.length > 0 ? (
                      project.workstreams.map((workstream, index) => (
                        <div
                          key={index}
                          onClick={() => setSelectedWorkstreamIndex(index)}
                          className={`flex-shrink-0 flex items-center gap-3 px-4 py-3 border rounded-lg transition-all cursor-pointer ${
                            selectedWorkstreamIndex === index
                              ? 'border-accent bg-accent/5 shadow-sm'
                              : 'border-border/50 hover:border-border hover:bg-muted/20'
                          }`}
                        >
                          <Layers className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          <span className="text-sm font-medium text-foreground whitespace-nowrap">
                            {workstream.name}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="flex-shrink-0 w-64 p-6 text-center text-muted-foreground border border-dashed border-border rounded-lg">
                        <Layers className="w-6 h-6 mx-auto mb-2 opacity-50" />
                        <p className="text-xs">No workstreams</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom - Full Width Detail Panel */}
              <div className="flex-1 overflow-hidden">
                {selectedWorkstreamIndex !== null && project.workstreams?.[selectedWorkstreamIndex] ? (
                  <div className="h-full space-y-6 overflow-y-auto">
                    {/* Selected Workstream Header */}
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 space-y-2">
                          {project.workstreams[selectedWorkstreamIndex].description && (
                            <p className="text-sm text-foreground leading-relaxed max-w-2xl">
                              {project.workstreams[selectedWorkstreamIndex].description}
                            </p>
                          )}
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span>Created Dec 1, 2024</span>
                            <span>•</span>
                            <span>Last active 3 days ago</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs">
                            <Edit className="w-3 h-3 mr-1" />
                            Edit
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs">
                            Archive
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Summary Stats - Now in a single row */}
                    <div className="space-y-4">
                      <h4 className="text-sm font-medium text-muted-foreground tracking-wide">SUMMARY STATS</h4>
                      
                      {workstreamAnalytics.loading ? (
                        <div className="grid grid-cols-4 gap-4">
                          {Array.from({ length: 4 }).map((_, idx) => (
                            <div key={idx} className="p-3 bg-muted/20 rounded-lg text-center animate-pulse">
                              <div className="h-6 bg-gray-300 rounded mb-1"></div>
                              <div className="h-3 bg-gray-200 rounded"></div>
                            </div>
                          ))}
                        </div>
                      ) : workstreamAnalytics.error ? (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-center">
                          <div className="text-sm text-red-600">Failed to load analytics</div>
                          <button 
                            onClick={() => workstreamAnalytics.refresh()}
                            className="text-xs text-red-500 underline mt-1"
                          >
                            Retry
                          </button>
                        </div>
                      ) : workstreamAnalytics.hasData ? (
                        <div className="grid grid-cols-4 gap-4">
                          <div className="p-3 bg-muted/20 rounded-lg text-center">
                            <div className="text-lg font-semibold text-foreground">
                              {formatHours(workstreamAnalytics.analytics!.total_hours)}
                            </div>
                            <div className="text-xs text-muted-foreground">Total Hours</div>
                          </div>
                          <div className="p-3 bg-muted/20 rounded-lg text-center">
                            <div className="text-lg font-semibold text-foreground">
                              {workstreamAnalytics.analytics!.total_session_count}
                            </div>
                            <div className="text-xs text-muted-foreground">Sessions</div>
                          </div>
                          <div className="p-3 bg-muted/20 rounded-lg text-center">
                            <div className="text-lg font-semibold text-foreground">
                              {formatHours(workstreamAnalytics.averageHoursPerSession)}
                            </div>
                            <div className="text-xs text-muted-foreground">Avg/Session</div>
                          </div>
                          <div className="p-3 bg-muted/20 rounded-lg text-center">
                            <div className="text-lg font-semibold text-foreground">
                              {workstreamAnalytics.analytics!.last_active_date ? 
                                Math.ceil((Date.now() - new Date(workstreamAnalytics.analytics!.last_active_date).getTime()) / (1000 * 60 * 60 * 24)) + 'd' :
                                'N/A'
                              }
                            </div>
                            <div className="text-xs text-muted-foreground">Last Active</div>
                          </div>
                        </div>
                      ) : (
                        <div className="p-6 text-center text-muted-foreground">
                          <div className="text-sm">No analytics data available</div>
                          <div className="text-xs mt-1">Start logging sessions to see stats</div>
                        </div>
                      )}
                    </div>

                    {/* Weekly Summary */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-medium text-muted-foreground tracking-wide">LATEST WEEKLY SUMMARY</h4>
                        {workstreamWeeklySummary.generating && (
                          <div className="w-3 h-3 border border-blue-600 border-t-transparent rounded-full animate-spin" />
                        )}
                      </div>
                      
                      {(workstreamWeeklySummary.loading || workstreamWeeklySummary.generating) && !workstreamWeeklySummary.data ? (
                        <div className="p-4 bg-muted/10 rounded-lg border border-border/30 animate-pulse">
                          <div className="h-4 bg-gray-300 rounded mb-2"></div>
                          <div className="h-3 bg-gray-200 rounded mb-3"></div>
                          <div className="h-3 bg-gray-200 rounded mb-1"></div>
                          <div className="h-3 bg-gray-200 rounded w-3/4"></div>
                          <p className="text-xs text-muted-foreground mt-3">
                            {workstreamWeeklySummary.generating ? 'Generating AI-powered summary...' : 'Loading summary...'}
                          </p>
                        </div>
                      ) : workstreamWeeklySummary.error ? (
                        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                          <div className="text-sm text-yellow-800 font-medium mb-1">Weekly Summary Unavailable</div>
                          <div className="text-xs text-yellow-700">Unable to generate summary for this workstream</div>
                        </div>
                      ) : workstreamWeeklySummary.hasData ? (
                        <div className="p-4 bg-muted/10 rounded-lg border border-border/30">
                          <div className="flex justify-between items-start mb-2">
                            <h5 className="text-sm font-medium text-foreground">
                              {workstreamWeeklySummary.data!.period_label}
                            </h5>
                            <span className="text-xs text-muted-foreground">
                              {formatHours(workstreamWeeklySummary.data!.source_data_hours)} invested
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                            {workstreamWeeklySummary.data!.executive_summary}
                          </p>
                          {workstreamWeeklySummary.data!.accomplishments.length > 0 && (
                            <div className="space-y-2">
                              <div className="text-xs font-medium text-muted-foreground">Key Accomplishments:</div>
                              <ul className="text-xs text-muted-foreground space-y-1 ml-3">
                                {workstreamWeeklySummary.data!.accomplishments.slice(0, 3).map((accomplishment, idx) => (
                                  <li key={idx}>• {accomplishment.description || accomplishment.title || accomplishment}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          <div className="pt-2 border-t border-border/30 text-xs text-muted-foreground mt-3">
                            Generated: {new Date(workstreamWeeklySummary.data!.generated_at).toLocaleDateString()}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    {/* Accomplishments Timeline */}
                    <div className="space-y-4">
                      <h4 className="text-sm font-medium text-muted-foreground tracking-wide">ACCOMPLISHMENTS TIMELINE</h4>
                      
                      <div className="relative overflow-x-auto">
                        {(() => {
                          // Mock accomplishments with real dates
                          const accomplishments = [
                            { date: "2024-12-15", title: "First API Integration", type: "milestone" },
                            { date: "2025-01-05", title: "Authentication System", type: "feature" },
                            { date: "2025-01-18", title: "Error Handling Complete", type: "improvement" },
                            { date: "2025-01-26", title: "Validation Framework", type: "milestone" }
                          ];

                          // Calculate timeline bounds
                          const startDate = new Date("2024-12-01"); // Start of first month
                          const endDate = new Date("2025-02-01"); // Start of month after last event
                          const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
                          const timelineWidth = Math.max(600, totalDays * 8); // 8px per day, minimum 600px

                          // Generate month markers
                          const monthMarkers = [];
                          const currentDate = new Date(startDate);
                          while (currentDate < endDate) {
                            const monthStart = new Date(currentDate);
                            const daysFromStart = Math.ceil((monthStart.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
                            const position = (daysFromStart / totalDays) * 100;
                            
                            monthMarkers.push({
                              date: new Date(monthStart),
                              position: position,
                              label: monthStart.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
                            });
                            
                            currentDate.setMonth(currentDate.getMonth() + 1);
                          }

                          return (
                            <div className="relative" style={{ minWidth: `${timelineWidth}px`, height: '120px' }}>
                              {/* Timeline line */}
                              <div className="absolute top-12 left-0 right-0 h-0.5 bg-border/50"></div>
                              
                              {/* Month markers */}
                              {monthMarkers.map((marker, idx) => (
                                <div
                                  key={idx}
                                  className="absolute top-0"
                                  style={{ left: `${marker.position}%` }}
                                >
                                  <div className="w-px h-6 bg-border/30"></div>
                                  <div className="text-xs text-muted-foreground mt-1 -translate-x-1/2">
                                    {marker.label}
                                  </div>
                                </div>
                              ))}

                              {/* Accomplishment markers */}
                              {accomplishments.map((event, idx) => {
                                const eventDate = new Date(event.date);
                                const daysFromStart = Math.ceil((eventDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
                                const position = (daysFromStart / totalDays) * 100;
                                
                                return (
                                  <div
                                    key={idx}
                                    className="absolute top-10"
                                    style={{ left: `${position}%` }}
                                  >
                                    <div className="flex flex-col items-center -translate-x-1/2">
                                      <div className="w-3 h-3 rounded-full border-2 border-accent bg-accent relative z-10"></div>
                                      <div className="text-center mt-3 max-w-24">
                                        <div className="text-xs font-medium text-foreground">
                                          {eventDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                        </div>
                                        <div className="text-xs text-muted-foreground mt-1 leading-tight">
                                          {event.title}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Recent Sessions */}
                    <div className="space-y-4">
                      <h4 className="text-sm font-medium text-muted-foreground tracking-wide">RECENT SESSIONS</h4>
                      
                      {workstreamSessions.loading ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {Array.from({ length: 4 }).map((_, idx) => (
                            <div key={idx} className="p-3 bg-muted/10 rounded border border-border/30 animate-pulse">
                              <div className="h-4 bg-gray-300 rounded mb-2"></div>
                              <div className="h-3 bg-gray-200 rounded w-1/3"></div>
                            </div>
                          ))}
                        </div>
                      ) : workstreamSessions.error ? (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-center">
                          <div className="text-sm text-red-600">Failed to load sessions</div>
                          <button 
                            onClick={() => workstreamSessions.refresh()}
                            className="text-xs text-red-500 underline mt-1"
                          >
                            Retry
                          </button>
                        </div>
                      ) : workstreamSessions.hasData ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {workstreamSessions.sessions.slice(0, 4).map((session) => {
                            const sessionDate = new Date(session.started_at);
                            const durationHours = session.duration_minutes / 60;
                            return (
                              <div key={session.id} className="p-3 bg-muted/10 rounded border border-border/30">
                                <div className="flex justify-between items-start">
                                  <h5 className="text-sm font-medium text-foreground">
                                    {session.project_name || `Session ${session.id.slice(-4)}`}
                                  </h5>
                                  <span className="text-xs text-accent font-medium">
                                    {formatHours(durationHours)}
                                  </span>
                                </div>
                                <div className="text-xs text-muted-foreground mt-1">
                                  {sessionDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                </div>
                                {session.notes && (
                                  <div className="text-xs text-muted-foreground mt-1 line-clamp-1">
                                    {session.notes}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-6 text-center text-muted-foreground">
                          <div className="text-sm">No sessions recorded yet</div>
                          <div className="text-xs mt-1">Sessions will appear here once logged</div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center text-muted-foreground">
                    <div className="text-center">
                      <Layers className="w-16 h-16 mx-auto mb-4 opacity-30" />
                      <p className="text-sm">Select a workstream above to view details</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'sessions' && (
            <div className="space-y-6 h-full flex flex-col">
              {/* Sessions Database - Notion-like Table */}
              <div className="flex-1 space-y-4">
                {/* Header with Actions */}
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold">All Sessions</h3>
                    <p className="text-sm text-muted-foreground">
                      Complete database of sessions for {project.name}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="text-xs hover:border-accent hover:text-accent hover:bg-accent/5">
                      Filter
                    </Button>
                  </div>
                </div>

                {/* Table */}
                <div className="border border-border/40 rounded-lg overflow-hidden">
                  {/* Table Header */}
                  <div className="bg-muted/30 border-b border-border/40 grid grid-cols-12 gap-4 p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    <div className="col-span-2">Session Title</div>
                    <div className="col-span-2">Workstream</div>
                    <div className="col-span-2">Date</div>
                    <div className="col-span-1">Duration</div>
                    <div className="col-span-5">Summary</div>
                  </div>

                  {/* Table Rows */}
                  <div className="flex-1 overflow-y-auto" style={{maxHeight: 'calc(100vh - 300px)'}}>
                    {projectSessions.loading ? (
                      <div className="p-8 text-center">
                        <div className="animate-pulse">
                          <div className="h-4 bg-gray-200 rounded mb-3 w-3/4 mx-auto"></div>
                          <div className="h-4 bg-gray-200 rounded mb-3 w-2/3 mx-auto"></div>
                          <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto"></div>
                        </div>
                        <p className="text-sm text-muted-foreground mt-4">Loading sessions...</p>
                      </div>
                    ) : projectSessions.error ? (
                      <div className="p-8 text-center">
                        <p className="text-sm text-red-600">Failed to load sessions</p>
                        <p className="text-xs text-muted-foreground mt-1">{projectSessions.error}</p>
                      </div>
                    ) : projectSessions.sessions.length === 0 ? (
                      <div className="p-8 text-center">
                        <p className="text-sm text-muted-foreground">No sessions recorded yet</p>
                        <p className="text-xs text-muted-foreground mt-1">Sessions will appear here once they're logged</p>
                      </div>
                    ) : (
                      projectSessions.sessions.map((session) => {
                        const { date, time } = formatSessionDate(session.started_at);
                        const workstream = project.workstreams?.find(ws => ws.id === session.project_id);
                        const workstreamName = workstream?.name || 'Unknown Workstream';
                        
                        return (
                          <div 
                            key={session.id} 
                            className="border-b border-border/20 grid grid-cols-12 gap-4 p-3 hover:bg-muted/10 transition-colors cursor-pointer"
                            onClick={() => setSelectedSession(session)}
                          >
                            {/* Session Title */}
                            <div className="col-span-2">
                              <div className="font-medium text-sm text-foreground">
                                Work Session
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {session.id.slice(0, 8)}
                              </div>
                            </div>

                            {/* Workstream */}
                            <div className="col-span-2 flex justify-center">
                              <div className="inline-flex items-center px-2.5 py-1.5 rounded-full text-xs font-medium bg-muted/50 text-muted-foreground border border-border/40 whitespace-nowrap max-w-full">
                                <span className="truncate" title={workstreamName}>
                                  {workstreamName}
                                </span>
                              </div>
                            </div>

                            {/* Date */}
                            <div className="col-span-2 text-sm text-foreground">
                              {date}
                              <div className="text-xs text-muted-foreground">
                                {time}
                              </div>
                            </div>

                            {/* Duration */}
                            <div className="col-span-1 text-sm font-medium text-accent text-center">
                              {formatSessionDuration(session.duration_minutes)}
                            </div>

                            {/* Summary */}
                            <div className="col-span-5 text-sm text-muted-foreground">
                              <div className="line-clamp-2 leading-relaxed">
                                {session.notes || 'No notes'}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Footer Stats */}
                <div className="flex items-center justify-between text-sm text-muted-foreground pt-4 border-t border-border/40">
                  <div>
                    Showing {projectSessions.totalSessions} sessions • Total: {projectSessions.totalHours.toFixed(1)}h logged
                  </div>
                  <div className="flex items-center gap-4">
                    <span>Last updated: Today</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="space-y-6">
              {/* Project Details - Full Width */}
              <div>
                <h3 className="text-sm font-medium text-muted-foreground tracking-wide mb-4">PROJECT DETAILS</h3>
                <div className="bg-muted/30 rounded-lg p-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-sm">
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Project ID</dt>
                      <dd className="font-mono text-xs text-foreground bg-background px-2 py-1 rounded border">
                        {project.id}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Workstreams</dt>
                      <dd className="text-foreground font-medium">{project.workstreams?.length || 0} active</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Created</dt>
                      <dd className="text-foreground">{formatDate(project.created_at)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Last Updated</dt>
                      <dd className="text-foreground">{formatDate(project.updated_at)}</dd>
                    </div>
                  </div>
                </div>
              </div>

              {/* Divider */}
              <div className="border-t border-border/40" />

              {/* Project Status */}
              <div>
                <h3 className="text-sm font-medium text-muted-foreground tracking-wide mb-4">PROJECT STATUS</h3>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="text-sm text-muted-foreground">
                      Current status:
                    </div>
                    <Badge variant="secondary" className="gap-1.5">
                      <div className={`w-2 h-2 rounded-full ${
                        project.status === 'active' ? 'bg-green-500' :
                        project.status === 'paused' ? 'bg-gray-400' :
                        project.status === 'completed' ? 'bg-blue-500' : 'bg-gray-400'
                      }`} />
                      {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
                    </Badge>
                  </div>
                  
                  <div className="flex gap-2">
                    {statusOptions.map(option => (
                      <Button
                        key={option.value}
                        variant={project.status === option.value ? "default" : "ghost"}
                        size="sm"
                        onClick={() => handleStatusChange(option.value)}
                        className="h-8 px-3 text-xs"
                      >
                        {option.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Divider */}
              <div className="border-t border-border/40" />

              {/* Data Export */}
              <div>
                <h3 className="text-sm font-medium text-muted-foreground tracking-wide mb-4">EXPORT DATA</h3>
                
                <div className="bg-muted/30 rounded-lg border border-border/40 p-6">
                  <SettingsItem
                    label="Export Project"
                    description="Generate overview, summary, and session log files"
                    layout="horizontal"
                  >
                    <div className="flex justify-end">
                      <Button 
                        variant="outline" 
                        onClick={handleExportProject}
                        className="transition-all duration-200 hover:bg-muted/50 hover:border-accent/50 text-xs"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Export Project
                      </Button>
                    </div>
                  </SettingsItem>
                </div>
              </div>

              {/* Divider */}
              <div className="border-t border-border/40" />

              {/* Danger Zone */}
              <div>
                <h3 className="text-sm font-medium text-muted-foreground tracking-wide mb-4">DANGER ZONE</h3>
                
                <div className="bg-red-50 dark:bg-red-950/20 rounded-lg border border-red-200 dark:border-red-800 p-6 space-y-6">
                  {/* Archive Project */}
                  <SettingsItem
                    label="Archive this project"
                    description="Mark this project as archived and hide it from active lists. Can be restored later."
                    layout="horizontal"
                  >
                    <div className="flex justify-end">
                      <Button 
                        variant="outline" 
                        onClick={handleArchiveProject}
                        className="border-orange-300 text-orange-700 hover:bg-orange-50 dark:border-orange-600 dark:text-orange-400 dark:hover:bg-orange-950/20 transition-all duration-200 text-xs"
                      >
                        <Archive className="w-4 h-4 mr-2" />
                        Archive Project
                      </Button>
                    </div>
                  </SettingsItem>
                  
                  {/* Delete Project */}
                  <div className="border-t border-red-200 dark:border-red-800 pt-6">
                    <SettingsItem
                      label="Delete this project"
                      description="Once you delete a project, there is no going back. Please be certain."
                      layout="horizontal"
                    >
                      <div className="flex justify-end">
                        <Button 
                          variant="destructive"
                          onClick={handleDeleteProject}
                          className="transition-all duration-200 hover:bg-red-700 text-xs"
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete Project
                        </Button>
                      </div>
                    </SettingsItem>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
      
      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={confirmationModal.isOpen}
        onClose={closeConfirmationModal}
        onConfirm={confirmationModal.action}
        title={confirmationModal.title}
        description={confirmationModal.description}
        type={confirmationModal.type === 'delete' ? 'typing' : 'simple'}
        variant={confirmationModal.type === 'delete' ? 'danger' : 'warning'}
        requiredText={confirmationModal.type === 'delete' ? project?.name : undefined}
        confirmText={confirmationModal.type === 'delete' ? 'Delete Project' : 'Archive Project'}
        icon={confirmationModal.type === 'delete' ? Trash2 : Archive}
      />

      {/* Session Detail Modal */}
      {selectedSession && (
        <Dialog open={!!selectedSession} onOpenChange={() => setSelectedSession(null)}>
          <DialogContent className="w-[60vw] max-w-[60vw] h-[68vh] max-h-[68vh] overflow-y-auto !w-[60vw]" style={{ width: '60vw', maxWidth: '60vw', height: '68vh', maxHeight: '68vh' }}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-muted-foreground" />
                Session Details
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-6">
              {/* Session Header */}
              <div className="bg-muted/20 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-lg">Work Session</h3>
                  <div className="text-sm text-muted-foreground">
                    {selectedSession.id.slice(0, 8)}
                  </div>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                      Workstream
                    </dt>
                    <dd>
                      <div className="inline-flex items-center px-2.5 py-1.5 rounded-full text-xs font-medium bg-muted/50 text-muted-foreground border border-border/40">
                        {project?.workstreams?.find(ws => ws.id === selectedSession.project_id)?.name || 'Unknown'}
                      </div>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                      Duration
                    </dt>
                    <dd className="font-medium text-accent">
                      {formatSessionDuration(selectedSession.duration_minutes)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                      Start Time
                    </dt>
                    <dd>
                      {(() => {
                        const { date, time } = formatSessionDate(selectedSession.started_at);
                        return `${date} ${time}`;
                      })()}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                      End Time
                    </dt>
                    <dd>
                      {(() => {
                        const { date, time } = formatSessionDate(selectedSession.ended_at);
                        return time;
                      })()}
                    </dd>
                  </div>
                </div>
              </div>

              {/* Session Notes */}
              <div>
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  Session Notes
                </h4>
                <div className="bg-muted/10 rounded-lg p-4 border border-border/20">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">
                    {selectedSession.notes || 'No notes recorded for this session.'}
                  </p>
                </div>
              </div>

              {/* Session Metadata */}
              <div>
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <Info className="w-4 h-4 text-muted-foreground" />
                  Session Information
                </h4>
                <div className="bg-muted/10 rounded-lg p-4 border border-border/20">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                        Session ID
                      </dt>
                      <dd className="font-mono text-xs bg-background px-2 py-1 rounded border">
                        {selectedSession.id}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                        Created
                      </dt>
                      <dd>
                        {(() => {
                          const { date, time } = formatSessionDate(selectedSession.created_at);
                          return `${date} at ${time}`;
                        })()}
                      </dd>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </Dialog>
  );
};