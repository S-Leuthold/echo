/**
 * Clean Hierarchical Projects Type Definitions
 * 
 * TypeScript interfaces and Zod schemas for the new v2 API with hierarchical project structure.
 * This implements parent projects containing workstreams with proper constraints.
 */

import { z } from "zod";

// ===== ENUMS =====

export const ProjectStatusSchema = z.enum(['active', 'paused', 'completed', 'archived']);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const ProjectCategorySchema = z.enum(['research', 'writing', 'software', 'creative', 'admin', 'personal']);
export type ProjectCategory = z.infer<typeof ProjectCategorySchema>;

// ===== CORE DATA MODELS =====

/**
 * Base project interface - can be either parent or workstream
 */
export const ProjectSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(200),
  parent_id: z.string().uuid().nullable().optional(),
  category: ProjectCategorySchema.nullable().optional(),
  objective: z.string().min(1).max(500).nullable().optional(),
  description: z.string().max(2500).nullable().optional(),
  ai_summary: z.string().nullable().optional(), // AI-generated summary from backend
  status: ProjectStatusSchema,
  estimated_hours: z.number().positive().max(10000).nullable().optional(),
  due_date: z.string().date().nullable().optional(),
  created_at: z.string(), // Accept any datetime format from API
  updated_at: z.string(), // Accept any datetime format from API
});

export type Project = z.infer<typeof ProjectSchema>;

/**
 * Parent project with embedded workstreams and rollup analytics
 */
export const ParentProjectSchema = ProjectSchema.extend({
  parent_id: z.null(), // Parent projects have parent_id as null
  category: z.null(),  // Parent projects have category as null  
  workstreams: z.array(ProjectSchema).nullable().optional(),
  rollup: z.object({
    total_hours: z.number(),
    hours_this_week: z.number(),
    hours_last_week: z.number().nullable().optional(),
    total_sessions: z.number(),
    sessions_this_week: z.number(),
    last_session_date: z.string().date().nullable().optional(),
    workstream_breakdown: z.record(z.string(), z.number()),
  }).nullable().optional(),
});

export type ParentProject = z.infer<typeof ParentProjectSchema>;

/**
 * Workstream (child project) with required parent_id and category
 */
export const WorkstreamSchema = ProjectSchema.extend({
  parent_id: z.string().uuid(), // Workstreams must have parent_id
  category: ProjectCategorySchema, // Workstreams must have category
});

export type Workstream = z.infer<typeof WorkstreamSchema>;

/**
 * Session attached to a workstream
 */
export const SessionSchema = z.object({
  id: z.string().uuid(),
  project_id: z.string().uuid(), // Must reference a workstream
  started_at: z.string().datetime(),
  ended_at: z.string(), // Accept any datetime format from API
  duration_minutes: z.number().int().min(1),
  notes: z.string().max(2000).optional(),
  created_at: z.string(), // Accept any datetime format from API
});

export type Session = z.infer<typeof SessionSchema>;

/**
 * Session reassignment audit event
 */
export const SessionAuditEventSchema = z.object({
  id: z.string().uuid(),
  session_id: z.string().uuid(),
  from_project_id: z.string().uuid().optional(),
  to_project_id: z.string().uuid(),
  actor: z.enum(['user', 'ai', 'rule']),
  reason: z.string().max(200).optional(),
  created_at: z.string(), // Accept any datetime format from API
});

export type SessionAuditEvent = z.infer<typeof SessionAuditEventSchema>;

// ===== REQUEST SCHEMAS =====

/**
 * Create workstream request
 */
export const WorkstreamCreateSchema = z.object({
  name: z.string().min(1).max(100),
  category: ProjectCategorySchema,
  description: z.string().max(500).optional(),
});

export type WorkstreamCreate = z.infer<typeof WorkstreamCreateSchema>;

/**
 * Create parent project request
 */
export const ProjectCreateRequestSchema = z.object({
  name: z.string().min(1).max(200),
  objective: z.string().min(1).max(500).optional(),
  description: z.string().max(2500).optional(),
  estimated_hours: z.number().positive().max(10000).optional(),
  due_date: z.string().date().optional(),
  workstreams: z.array(WorkstreamCreateSchema).max(10).optional(),
});

export type ProjectCreateRequest = z.infer<typeof ProjectCreateRequestSchema>;

/**
 * Add workstreams to existing project request
 */
export const WorkstreamAddRequestSchema = z.object({
  workstreams: z.array(WorkstreamCreateSchema).min(1).max(10),
});

export type WorkstreamAddRequest = z.infer<typeof WorkstreamAddRequestSchema>;

/**
 * Create session request
 */
export const SessionCreateRequestSchema = z.object({
  project_id: z.string().uuid(),
  started_at: z.string().datetime(),
  ended_at: z.string(), // Accept any datetime format from API
  notes: z.string().max(2000).optional(),
}).refine(
  (data) => new Date(data.ended_at) > new Date(data.started_at),
  { message: "ended_at must be after started_at", path: ["ended_at"] }
);

export type SessionCreateRequest = z.infer<typeof SessionCreateRequestSchema>;

/**
 * Session reassignment request
 */
export const SessionReassignRequestSchema = z.object({
  to_project_id: z.string().uuid(),
  from_project_id: z.string().uuid().optional(), // For idempotency
  reason: z.string().max(200).optional(),
});

export type SessionReassignRequest = z.infer<typeof SessionReassignRequestSchema>;

/**
 * Undo session reassignment request
 */
export const SessionUndoRequestSchema = z.object({
  audit_event_id: z.string().uuid(),
});

export type SessionUndoRequest = z.infer<typeof SessionUndoRequestSchema>;

/**
 * Archive project request
 */
export const ArchiveProjectRequestSchema = z.object({
  force_archive_children: z.boolean().default(false),
});

export type ArchiveProjectRequest = z.infer<typeof ArchiveProjectRequestSchema>;

// ===== RESPONSE SCHEMAS =====

/**
 * Project list response
 */
export const ProjectListResponseSchema = z.object({
  projects: z.array(ParentProjectSchema),
  total: z.number(),
});

export type ProjectListResponse = z.infer<typeof ProjectListResponseSchema>;

/**
 * Analytics response
 */
export const AnalyticsResponseSchema = z.object({
  project_id: z.string().uuid(),
  total_hours: z.number(),
  hours_this_week: z.number(),
  hours_last_week: z.number(),
  total_sessions: z.number(),
  sessions_this_week: z.number(),
  last_session_date: z.string().date().optional(),
  workstream_breakdown: z.record(z.string(), z.number()),
  window_days: z.number(),
});

export type AnalyticsResponse = z.infer<typeof AnalyticsResponseSchema>;

// ===== UTILITY TYPES =====

/**
 * Project with hierarchical context for UI components
 */
export type ProjectWithContext = ParentProject & {
  // Computed fields for UI
  is_parent: true;
  workstream_count: number;
  active_workstream_count: number;
  has_recent_activity: boolean;
  primary_categories: ProjectCategory[]; // Top categories from workstreams
};

/**
 * Workstream with parent context for UI components  
 */
export type WorkstreamWithContext = Workstream & {
  // Computed fields for UI
  is_parent: false;
  parent_name: string;
  full_display_name: string; // "Parent Name > Workstream Name"
  session_count: number;
  recent_session_date: Date | null;
};

/**
 * Flattened project for backwards compatibility
 */
export type FlatProject = {
  id: string;
  name: string;
  type: string; // Mapped from category or "parent"  
  status: ProjectStatus;
  description: string;
  parent_context?: {
    parent_id: string;
    parent_name: string;
    is_workstream: true;
  };
  // Traditional project fields for compatibility
  hours_this_week: number;
  total_hours: number;
  sessions_this_week: number;
  created_date: string;
  updated_date: string;
};

// ===== VALIDATION HELPERS =====

/**
 * Validate API response matches expected schema
 */
export function validateProjectResponse(data: unknown): ParentProject {
  return ParentProjectSchema.parse(data);
}

export function validateProjectListResponse(data: unknown): ProjectListResponse {
  return ProjectListResponseSchema.parse(data);
}

export function validateSession(data: unknown): Session {
  return SessionSchema.parse(data);
}

/**
 * Transform parent project to flat structure for backwards compatibility
 */
export function flattenProjectHierarchy(parent: ParentProject): FlatProject[] {
  const results: FlatProject[] = [];
  
  // Add parent as section header
  results.push({
    id: parent.id,
    name: parent.name,
    type: "parent",
    status: parent.status,
    description: parent.description || "",
    hours_this_week: parent.rollup?.hours_this_week || 0,
    total_hours: parent.rollup?.total_hours || 0,
    sessions_this_week: parent.rollup?.sessions_this_week || 0,
    created_date: parent.created_at.split('T')[0],
    updated_date: parent.updated_at.split('T')[0],
  });
  
  // Add workstreams as regular projects
  if (parent.workstreams) {
    for (const workstream of parent.workstreams) {
      results.push({
        id: workstream.id,
        name: workstream.name,
        type: workstream.category || "workstream",
        status: workstream.status,
        description: workstream.description || "",
        parent_context: {
          parent_id: parent.id,
          parent_name: parent.name,
          is_workstream: true,
        },
        hours_this_week: 0, // Would need individual workstream analytics
        total_hours: 0,
        sessions_this_week: 0,
        created_date: workstream.created_at.split('T')[0],
        updated_date: workstream.updated_at.split('T')[0],
      });
    }
  }
  
  return results;
}

/**
 * Category display labels for UI
 */
export const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  research: "Research",
  writing: "Writing", 
  software: "Software",
  creative: "Creative",
  admin: "Admin",
  personal: "Personal",
};

/**
 * Category colors for UI
 */
export const CATEGORY_COLORS: Record<ProjectCategory, string> = {
  research: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  writing: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  software: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  creative: "bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200",
  admin: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  personal: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
};