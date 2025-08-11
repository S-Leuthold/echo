/**
 * ProjectDetailModal Component - V2 Version
 * 
 * Simplified modal for displaying V2 ParentProject details with workstream overview.
 * Clean and focused on hierarchical project structure.
 */

"use client";

import React, { useState, useEffect, useRef } from 'react';
import { ParentProject } from '@/types/clean-projects';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  X, 
  Edit,
  Calendar,
  Clock,
  Target,
  Layers,
  Activity,
  Users,
  TrendingUp
} from 'lucide-react';
import { ActivityHeatmap } from './ActivityHeatmap';
import { ChartContainer, ChartConfig, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

// Generate empty activity data for heatmap (shows grid structure with no activity)
const generateEmptyActivityData = () => {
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
        data.push({
          date: dateString,
          hours: 0,
          sessions: 0,
          intensity: 0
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

// Generate mock workstream data for doughnut chart
const generateWorkstreamData = (project: any) => {
  // Mock data - in real implementation, this would come from project.workstreams
  return [
    { name: "Frontend UI", value: 35, fill: "#a8a29e" }, // Warm stone
    { name: "Backend API", value: 28, fill: "#86796d" }, // Warm taupe
    { name: "Data Viz", value: 20, fill: "#6b7c5b" }, // Sage green
    { name: "Research", value: 12, fill: "#c2915f" }, // Warm terracotta
    { name: "Planning", value: 5, fill: "#8b7355" } // Earthy brown
  ];
};

// Generate mock session data for recent activity
const generateMockSessions = () => {
  return [
    {
      title: "API Integration & Error Handling",
      date: "Jan 26, 2025",
      duration: "2.5h",
      workstream: "Backend Development",
      summary: "Integrated V2 API endpoints and implemented comprehensive error handling for edge cases.",
      tags: ["api", "error-handling", "debugging"]
    },
    {
      title: "UI Component Refactoring", 
      date: "Jan 25, 2025",
      duration: "1.5h",
      workstream: "Frontend UI",
      summary: "Refactored project cards and improved responsive layout across different screen sizes.",
      tags: ["ui", "components", "responsive"]
    },
    {
      title: "Research: Activity Visualization",
      date: "Jan 24, 2025", 
      duration: "45min",
      workstream: "Data Visualization",
      summary: "Explored different approaches for activity heatmaps and data visualization patterns.",
      tags: ["research", "visualization", "heatmap"]
    },
    {
      title: "Planning & Architecture Review",
      date: "Jan 23, 2025",
      duration: "1h",
      workstream: "Project Architecture", 
      summary: "Reviewed system architecture and planned upcoming feature implementations.",
      tags: ["planning", "architecture", "features"]
    },
    {
      title: "Database Schema Updates",
      date: "Jan 22, 2025",
      duration: "2h",
      workstream: "Backend Development",
      summary: "Updated database schema to support new project hierarchy and session tracking.",
      tags: ["database", "schema", "migration"]
    },
    {
      title: "User Feedback Analysis",
      date: "Jan 21, 2025",
      duration: "30min", 
      workstream: "Product Research",
      summary: "Analyzed user feedback and prioritized upcoming improvements based on usage patterns.",
      tags: ["feedback", "analysis", "users"]
    }
  ];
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
  const [activeTab, setActiveTab] = useState<'overview' | 'workstreams' | 'analytics'>('overview');
  const heatmapScrollRef = useRef<HTMLDivElement>(null);
  
  // Inline editing state
  const [editingName, setEditingName] = useState(false);
  const [editingSummary, setEditingSummary] = useState(false);
  const [tempName, setTempName] = useState('');
  const [tempSummary, setTempSummary] = useState('');
  
  // Workstream selection state
  const [selectedWorkstreamIndex, setSelectedWorkstreamIndex] = useState<number | null>(null);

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
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={tempName}
                    onChange={(e) => setTempName(e.target.value)}
                    className="text-xl font-semibold bg-transparent border-b border-border focus:border-accent focus:outline-none flex-1"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveNameEdit();
                      if (e.key === 'Escape') handleCancelEdit();
                    }}
                  />
                  <Button variant="ghost" size="sm" onClick={handleSaveNameEdit} className="h-6 px-2">
                    ✓
                  </Button>
                  <Button variant="ghost" size="sm" onClick={handleCancelEdit} className="h-6 px-2">
                    ✕
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2 group">
                  <DialogTitle className="text-xl font-semibold">
                    {tempName || project.name}
                  </DialogTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleStartEditingName}
                    className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Edit className="w-3 h-3" />
                  </Button>
                </div>
              )}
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
              { id: 'analytics', label: 'Analytics', icon: TrendingUp }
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

                  {/* Recent Sessions */}
                  <div className="border-t pt-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-medium text-muted-foreground tracking-wide">RECENT SESSIONS</h3>
                      <span className="text-xs text-muted-foreground">
                        {project.rollup?.hours_this_week?.toFixed(1) || 0}h this week
                      </span>
                    </div>
                    
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {/* Mock recent sessions - TODO: Connect to real session data */}
                      {generateMockSessions().map((session, index) => (
                        <div key={index} className="p-3 bg-muted/10 rounded-lg border border-border/30 hover:bg-muted/20 transition-colors">
                          <div className="flex justify-between items-start mb-2">
                            <div className="flex-1 min-w-0">
                              <h4 className="text-sm font-medium text-foreground truncate">
                                {session.title}
                              </h4>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-xs text-muted-foreground">
                                  {session.date}
                                </span>
                                <span className="text-xs text-accent font-medium">
                                  {session.duration}
                                </span>
                              </div>
                            </div>
                            <div className="ml-3">
                              <div className="px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent border border-accent/20">
                                {session.workstream}
                              </div>
                            </div>
                          </div>
                          {session.summary && (
                            <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                              {session.summary}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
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
                            dailyActivity={generateEmptyActivityData()}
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
                      
                      <div className="grid grid-cols-4 gap-4">
                        <div className="p-3 bg-muted/20 rounded-lg text-center">
                          <div className="text-lg font-semibold text-foreground">24.5h</div>
                          <div className="text-xs text-muted-foreground">Total Hours</div>
                        </div>
                        <div className="p-3 bg-muted/20 rounded-lg text-center">
                          <div className="text-lg font-semibold text-foreground">12</div>
                          <div className="text-xs text-muted-foreground">Sessions</div>
                        </div>
                        <div className="p-3 bg-muted/20 rounded-lg text-center">
                          <div className="text-lg font-semibold text-foreground">2.0h</div>
                          <div className="text-xs text-muted-foreground">Avg/Session</div>
                        </div>
                        <div className="p-3 bg-muted/20 rounded-lg text-center">
                          <div className="text-lg font-semibold text-foreground">3d</div>
                          <div className="text-xs text-muted-foreground">Last Active</div>
                        </div>
                      </div>
                    </div>

                    {/* Weekly Summary */}
                    <div className="space-y-4">
                      <h4 className="text-sm font-medium text-muted-foreground tracking-wide">LATEST WEEKLY SUMMARY</h4>
                      
                      <div className="p-4 bg-muted/10 rounded-lg border border-border/30">
                        <div className="flex justify-between items-start mb-2">
                          <h5 className="text-sm font-medium text-foreground">Week of Jan 20-26, 2025</h5>
                          <span className="text-xs text-muted-foreground">6.5h invested</span>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                          Focused on API integration and error handling. Successfully resolved several critical bugs in data validation that were causing user confusion. Made significant progress on the authentication flow.
                        </p>
                        <div className="space-y-2">
                          <div className="text-xs font-medium text-muted-foreground">Key Accomplishments:</div>
                          <ul className="text-xs text-muted-foreground space-y-1 ml-3">
                            <li>• Fixed OAuth token refresh mechanism</li>
                            <li>• Implemented proper error messages for API failures</li>
                            <li>• Added input validation for user registration</li>
                          </ul>
                        </div>
                      </div>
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
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {/* Mock recent sessions for this workstream */}
                        {[
                          { title: "API Endpoint Implementation", date: "Jan 26", duration: "2.5h" },
                          { title: "Database Schema Updates", date: "Jan 24", duration: "1.5h" },
                          { title: "Error Handling & Validation", date: "Jan 22", duration: "1.0h" },
                          { title: "OAuth Integration Testing", date: "Jan 20", duration: "1.5h" }
                        ].map((session, idx) => (
                          <div key={idx} className="p-3 bg-muted/10 rounded border border-border/30">
                            <div className="flex justify-between items-start">
                              <h5 className="text-sm font-medium text-foreground">{session.title}</h5>
                              <span className="text-xs text-accent font-medium">{session.duration}</span>
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">{session.date}</div>
                          </div>
                        ))}
                      </div>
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

          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Activity className="w-4 h-4" />
                    Activity Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center text-muted-foreground">
                    <TrendingUp className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>Analytics dashboard coming soon</p>
                    <p className="text-xs mt-1">Session tracking and progress visualization</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};