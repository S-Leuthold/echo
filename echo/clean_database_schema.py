# ==============================================================================
# FILE: echo/clean_database_schema.py
# PURPOSE: Clean, production-ready database schema for hierarchical projects
# AUTHOR: Dr. Sam Leuthold
# PROJECT: Echo
# ==============================================================================

# Import DB initialization first to register datetime adapters
from .db_init import initialize_db_adapters

import sqlite3
import json
import uuid
from datetime import datetime, date, timedelta
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass
from enum import Enum
from .config.database import DatabaseConfig


class ProjectStatus(Enum):
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class ProjectCategory(Enum):
    RESEARCH = "research"
    WRITING = "writing"
    SOFTWARE = "software"
    CREATIVE = "creative"
    ADMIN = "admin"
    PERSONAL = "personal"


@dataclass
class Project:
    """Represents a project (parent) or workstream (child)."""
    id: str
    name: str
    parent_id: Optional[str]  # None = parent, UUID = workstream
    category: Optional[ProjectCategory]  # None for parents, required for workstreams
    objective: Optional[str]
    description: Optional[str]
    ai_summary: Optional[str]  # AI-generated project summary
    status: ProjectStatus
    estimated_hours: Optional[float]
    due_date: Optional[date]
    created_at: datetime
    updated_at: datetime
    
    @property
    def is_parent(self) -> bool:
        return self.parent_id is None
    
    @property
    def is_workstream(self) -> bool:
        return self.parent_id is not None


@dataclass
class Session:
    """Represents a work session attached to a workstream."""
    id: str
    project_id: str  # Must be a workstream ID
    started_at: datetime
    ended_at: datetime
    notes: Optional[str]
    created_at: datetime
    
    @property
    def duration_minutes(self) -> int:
        """Calculate session duration in minutes."""
        delta = self.ended_at - self.started_at
        return int(delta.total_seconds() / 60)


@dataclass
class ProjectRollup:
    """Aggregated analytics for a parent project."""
    project_id: str
    total_hours: float
    hours_this_week: float
    hours_last_week: float
    total_sessions: int
    sessions_this_week: int
    last_session_date: Optional[date]
    workstream_breakdown: Dict[str, float]  # workstream_name -> hours


@dataclass
class SessionAnalysis:
    """AI-generated analysis of a work session."""
    id: str
    session_id: str
    project_id: str
    parent_project_id: Optional[str]
    summary: str
    detailed_analysis: Optional[str]
    key_insights: str  # JSON string
    extracted_keywords: str  # JSON string
    sentiment_score: Optional[float]
    productivity_score: Optional[float]
    focus_score: Optional[float]
    technical_decisions: Optional[str]  # JSON string
    code_patterns_identified: Optional[str]  # JSON string
    bugs_resolved: Optional[str]  # JSON string
    features_implemented: Optional[str]  # JSON string
    model_version: str
    model_temperature: float
    confidence_score: float
    processing_time_ms: Optional[int]
    token_count: Optional[int]
    analysis_date: date
    week_number: int
    month_number: int
    quarter: int
    is_stale: bool
    regeneration_trigger: Optional[str]
    previous_version_id: Optional[str]
    generated_at: datetime
    expires_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime


@dataclass
class ProjectReport:
    """AI-generated project intelligence report."""
    id: str
    project_id: str
    parent_project_id: Optional[str]
    report_type: str
    period_start: date
    period_end: date
    period_label: str
    executive_summary: str
    detailed_report: str
    metrics_snapshot: str  # JSON string
    accomplishments: str  # JSON string
    blockers: str  # JSON string
    decisions_required: str  # JSON string
    next_period_priorities: str  # JSON string
    workstream_contributions: Optional[str]  # JSON string
    child_report_ids: Optional[str]  # JSON string
    rollup_metrics: Optional[str]  # JSON string
    model_version: str
    confidence_score: float
    data_completeness: float
    generation_context: str  # JSON string
    source_session_count: int
    source_data_hours: float
    cache_key: str
    is_draft: bool
    is_stale: bool
    regeneration_reason: Optional[str]
    expires_at: Optional[datetime]
    user_feedback_score: Optional[int]
    user_edits: Optional[str]  # JSON string
    view_count: int
    last_viewed_at: Optional[datetime]
    generated_at: datetime
    published_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime


class CleanProjectDatabase:
    """
    Clean, production-ready database interface for hierarchical projects.
    Enforces proper constraints and provides efficient rollup analytics.
    """
    
    def __init__(self, db_path: str = None):
        if db_path is None:
            db_path = DatabaseConfig.get_projects_db_path()
        self.db_path = db_path
        # Ensure data directory exists
        DatabaseConfig.ensure_directories()
        # Enable thread safety and connection reuse
        self.conn = sqlite3.connect(
            db_path, 
            detect_types=sqlite3.PARSE_DECLTYPES,
            check_same_thread=False  # Allow multi-threading
        )
        self.conn.row_factory = sqlite3.Row
        self._setup_schema()
    
    def _setup_schema(self):
        """Create the clean database schema with proper constraints."""
        
        # Enable foreign keys
        self.conn.execute("PRAGMA foreign_keys = ON")
        
        # Projects table (unified parent + workstream)
        self.conn.execute("""
            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                parent_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
                name TEXT NOT NULL,
                category TEXT, -- enum: research, writing, software, creative, admin, personal
                objective TEXT,
                description TEXT,
                status TEXT NOT NULL DEFAULT 'active', -- enum: active, paused, completed, archived
                estimated_hours REAL, -- allows decimals
                due_date DATE,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                
                -- Parent/child invariants (SQLite doesn't support complex CHECK constraints,
                -- so we'll enforce these in the application layer)
                CHECK (status IN ('active', 'paused', 'completed', 'archived')),
                CHECK (category IN ('research', 'writing', 'software', 'creative', 'admin', 'personal') OR category IS NULL),
                CHECK (estimated_hours IS NULL OR estimated_hours > 0)
            )
        """)
        
        # Unique constraint: workstream names must be unique per parent
        self.conn.execute("""
            CREATE UNIQUE INDEX IF NOT EXISTS idx_workstream_names 
            ON projects(parent_id, name) WHERE parent_id IS NOT NULL
        """)
        
        # Sessions table with proper time constraints
        self.conn.execute("""
            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                started_at TIMESTAMP NOT NULL,
                ended_at TIMESTAMP NOT NULL,
                notes TEXT,
                minutes INTEGER GENERATED ALWAYS AS (CAST((julianday(ended_at) - julianday(started_at)) * 24 * 60 AS INTEGER)) STORED,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                
                CHECK (ended_at > started_at),
                CHECK ((julianday(ended_at) - julianday(started_at)) * 24 <= 24) -- max 24 hours
            )
        """)
        
        # Future-ready tables with proper enums and constraints
        # Milestones must reference parent projects only
        self.conn.execute("""
            CREATE TABLE IF NOT EXISTS milestones (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'todo',
                order_index INTEGER NOT NULL DEFAULT 0,
                estimated_hours REAL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                
                CHECK (status IN ('todo', 'doing', 'done'))
            )
        """)
        
        # Next steps must reference workstream projects only (children)
        self.conn.execute("""
            CREATE TABLE IF NOT EXISTS next_steps (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                text TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'ready',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                
                CHECK (status IN ('ready', 'blocked', 'done'))
            )
        """)
        
        # Session reassignment audit trail
        self.conn.execute("""
            CREATE TABLE IF NOT EXISTS session_project_events (
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
                from_project_id TEXT REFERENCES projects(id),
                to_project_id TEXT NOT NULL REFERENCES projects(id),
                actor TEXT NOT NULL CHECK (actor IN ('user', 'ai', 'rule')),
                reason TEXT,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)
        
        self.conn.execute("""
            CREATE TABLE IF NOT EXISTS weekly_summaries (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                week_start DATE NOT NULL,
                content TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                
                UNIQUE (project_id, week_start)
            )
        """)
        
        # Workstream accomplishments for timeline visualization
        self.conn.execute("""
            CREATE TABLE IF NOT EXISTS workstream_accomplishments (
                id TEXT PRIMARY KEY,
                workstream_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                date DATE NOT NULL,
                title TEXT NOT NULL,
                description TEXT,
                type TEXT NOT NULL DEFAULT 'milestone', -- milestone, feature, improvement, breakthrough, bug_fix, refactor
                session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL, -- optional link to originating session
                created_by_ai BOOLEAN NOT NULL DEFAULT FALSE, -- whether LLM auto-detected this accomplishment
                confidence_score REAL CHECK (confidence_score IS NULL OR (confidence_score >= 0 AND confidence_score <= 1)),
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                
                CHECK (type IN ('milestone', 'feature', 'improvement', 'breakthrough', 'bug_fix', 'refactor')),
                CHECK (length(title) > 0 AND length(title) <= 200)
            )
        """)
        
        # Performance indices
        self.conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_projects_parent 
            ON projects(parent_id)
        """)
        
        self.conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_sessions_project_date 
            ON sessions(project_id, started_at DESC)
        """)
        
        self.conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_workstream_accomplishments_workstream_date
            ON workstream_accomplishments(workstream_id, date DESC)
        """)
        
        self.conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_workstream_accomplishments_date
            ON workstream_accomplishments(date DESC)
        """)
        
        # Note: We'll create the recent sessions index dynamically when needed
        # since SQLite doesn't support non-deterministic expressions in partial indices
        
        # Auto-update timestamp triggers
        self.conn.execute("""
            CREATE TRIGGER IF NOT EXISTS update_projects_timestamp 
            AFTER UPDATE ON projects
            FOR EACH ROW
            BEGIN
                UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
            END
        """)
        
        self.conn.execute("""
            CREATE TRIGGER IF NOT EXISTS update_milestones_timestamp 
            AFTER UPDATE ON milestones
            FOR EACH ROW
            BEGIN
                UPDATE milestones SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
            END
        """)
        
        self.conn.execute("""
            CREATE TRIGGER IF NOT EXISTS update_next_steps_timestamp 
            AFTER UPDATE ON next_steps
            FOR EACH ROW
            BEGIN
                UPDATE next_steps SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
            END
        """)
        
        # Create rollup view for parent project analytics
        self.conn.execute("""
            DROP VIEW IF EXISTS v_parent_project_rollups
        """)
        
        self.conn.execute("""
            CREATE VIEW v_parent_project_rollups AS
            WITH session_data AS (
                SELECT 
                    p.parent_id as project_id,
                    p.name as workstream_name,
                    COUNT(s.id) as total_sessions,
                    SUM(s.minutes) as total_minutes,
                    MAX(date(s.started_at)) as last_session_date,
                    COUNT(CASE WHEN date(s.started_at) >= date('now', 'weekday 0', '-6 days') THEN s.id END) as sessions_this_week,
                    SUM(CASE WHEN date(s.started_at) >= date('now', 'weekday 0', '-6 days') THEN s.minutes ELSE 0 END) as minutes_this_week,
                    SUM(CASE WHEN date(s.started_at) >= date('now', 'weekday 0', '-13 days') 
                              AND date(s.started_at) < date('now', 'weekday 0', '-6 days') THEN s.minutes ELSE 0 END) as minutes_last_week
                FROM sessions s
                JOIN projects p ON s.project_id = p.id
                WHERE p.parent_id IS NOT NULL
                GROUP BY p.parent_id, p.name
            )
            SELECT 
                parent.id as project_id,
                COALESCE(SUM(sd.total_sessions), 0) as total_sessions,
                COALESCE(ROUND(SUM(sd.total_minutes) / 60.0, 2), 0.0) as total_hours,
                COALESCE(ROUND(SUM(sd.minutes_this_week) / 60.0, 2), 0.0) as hours_this_week,
                COALESCE(ROUND(SUM(sd.minutes_last_week) / 60.0, 2), 0.0) as hours_last_week,
                COALESCE(SUM(sd.sessions_this_week), 0) as sessions_this_week,
                MAX(sd.last_session_date) as last_session_date,
                json_group_object(sd.workstream_name, ROUND(sd.total_minutes / 60.0, 2)) as workstream_breakdown_json
            FROM projects parent
            LEFT JOIN session_data sd ON parent.id = sd.project_id
            WHERE parent.parent_id IS NULL
            GROUP BY parent.id
        """)
        
        self.conn.commit()
    
    def _enforce_workstream_constraint(self, project_id: str, operation: str):
        """Ensure project_id references a workstream (has parent_id)."""
        project = self.get_project(project_id)
        if not project:
            raise ValueError(f"Project {project_id} not found")
        if project.is_parent:
            raise ValueError(f"{operation} must reference a workstream, not a parent project")
    
    def _enforce_parent_constraint(self, project_id: str, operation: str):
        """Ensure project_id references a parent (no parent_id)."""
        project = self.get_project(project_id)
        if not project:
            raise ValueError(f"Project {project_id} not found")
        if not project.is_parent:
            raise ValueError(f"{operation} must reference a parent project, not a workstream")
    
    def create_project(self, name: str, objective: Optional[str] = None, description: Optional[str] = None,
                      ai_summary: Optional[str] = None, estimated_hours: Optional[float] = None, 
                      due_date: Optional[date] = None, workstreams: Optional[List[Dict[str, Any]]] = None) -> Tuple[Project, List[Project]]:
        """
        Create a parent project with optional workstreams.
        Returns (parent_project, workstream_list).
        """
        project_id = str(uuid.uuid4())
        now = datetime.now()
        
        # Validate constraints
        if not name.strip():
            raise ValueError("Project name cannot be empty")
        if objective and not objective.strip():
            raise ValueError("Project objective cannot be empty when provided")
        
        cursor = self.conn.cursor()
        
        # Create parent project
        cursor.execute("""
            INSERT INTO projects (id, name, objective, description, ai_summary, status, 
                                estimated_hours, due_date, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (project_id, name.strip(), objective.strip() if objective else None, description,
              ai_summary, ProjectStatus.ACTIVE.value, estimated_hours, due_date, now, now))
        
        parent = Project(
            id=project_id,
            name=name.strip(),
            parent_id=None,
            category=None,
            objective=objective.strip() if objective else None,
            description=description,
            ai_summary=ai_summary,
            status=ProjectStatus.ACTIVE,
            estimated_hours=estimated_hours,
            due_date=due_date,
            created_at=now,
            updated_at=now
        )
        
        # Create workstreams
        created_workstreams = []
        if workstreams:
            for ws in workstreams:
                workstream = self._create_workstream(parent.id, ws['name'], ws['category'], 
                                                   ws.get('description'), cursor)
                created_workstreams.append(workstream)
        else:
            # Create default "General" workstream with admin category for neutral tasks
            default_workstream = self._create_workstream(parent.id, "General", "admin", 
                                                        "Default workstream for general tasks", cursor)
            created_workstreams.append(default_workstream)
        
        self.conn.commit()
        return parent, created_workstreams
    
    def _create_workstream(self, parent_id: str, name: str, category: str,
                          description: Optional[str] = None, cursor=None) -> Project:
        """Create a workstream (child project) under a parent."""
        if cursor is None:
            cursor = self.conn.cursor()
        
        workstream_id = str(uuid.uuid4())
        now = datetime.now()
        
        # Validate category
        try:
            category_enum = ProjectCategory(category)
        except ValueError:
            raise ValueError(f"Invalid category: {category}")
        
        cursor.execute("""
            INSERT INTO projects (id, parent_id, name, category, description, ai_summary,
                                status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (workstream_id, parent_id, name.strip(), category_enum.value, 
              description, None, ProjectStatus.ACTIVE.value, now, now))
        
        return Project(
            id=workstream_id,
            name=name.strip(),
            parent_id=parent_id,
            category=category_enum,
            objective=None,
            description=description,
            ai_summary=None,
            status=ProjectStatus.ACTIVE,
            estimated_hours=None,
            due_date=None,
            created_at=now,
            updated_at=now
        )
    
    def add_workstreams(self, parent_id: str, workstreams: List[Dict[str, Any]]) -> List[Project]:
        """Add workstreams to an existing parent project."""
        # Verify parent exists and is actually a parent
        parent = self.get_project(parent_id)
        if not parent or not parent.is_parent:
            raise ValueError("Parent project not found or is not a parent")
        
        created_workstreams = []
        cursor = self.conn.cursor()
        
        for ws in workstreams:
            workstream = self._create_workstream(parent_id, ws['name'], ws['category'], 
                                               ws.get('description'), cursor)
            created_workstreams.append(workstream)
        
        self.conn.commit()
        return created_workstreams
    
    def get_project(self, project_id: str) -> Optional[Project]:
        """Get a single project by ID."""
        cursor = self.conn.cursor()
        cursor.execute("""
            SELECT id, parent_id, name, category, objective, description, ai_summary,
                   status, estimated_hours, due_date, created_at, updated_at
            FROM projects WHERE id = ?
        """, (project_id,))
        
        row = cursor.fetchone()
        if not row:
            return None
        
        return self._row_to_project(row)
    
    def get_project_with_workstreams(self, parent_id: str) -> Tuple[Optional[Project], List[Project]]:
        """Get a parent project with all its workstreams."""
        parent = self.get_project(parent_id)
        if not parent or not parent.is_parent:
            return None, []
        
        cursor = self.conn.cursor()
        cursor.execute("""
            SELECT id, parent_id, name, category, objective, description, ai_summary,
                   status, estimated_hours, due_date, created_at, updated_at
            FROM projects WHERE parent_id = ? ORDER BY created_at
        """, (parent_id,))
        
        workstreams = [self._row_to_project(row) for row in cursor.fetchall()]
        return parent, workstreams
    
    def get_all_parents(self) -> List[Project]:
        """Get all parent projects."""
        cursor = self.conn.cursor()
        cursor.execute("""
            SELECT id, parent_id, name, category, objective, description, ai_summary,
                   status, estimated_hours, due_date, created_at, updated_at
            FROM projects WHERE parent_id IS NULL ORDER BY updated_at DESC
        """)
        
        return [self._row_to_project(row) for row in cursor.fetchall()]
    
    def update_project(self, project_id: str, **kwargs) -> bool:
        """Update project fields (name, status, description, etc.)."""
        if not kwargs:
            return False
        
        # Build SET clause dynamically based on provided fields
        set_clauses = []
        params = []
        
        allowed_fields = {
            'name', 'objective', 'description', 'ai_summary', 
            'status', 'estimated_hours', 'due_date', 'updated_at'
        }
        
        for field, value in kwargs.items():
            if field not in allowed_fields:
                continue
            
            set_clauses.append(f"{field} = ?")
            
            # Handle enum values
            if field == 'status' and hasattr(value, 'value'):
                params.append(value.value)
            elif field == 'category' and hasattr(value, 'value'):
                params.append(value.value)
            else:
                params.append(value)
        
        if not set_clauses:
            return False
        
        # Add project_id for WHERE clause
        params.append(project_id)
        
        cursor = self.conn.cursor()
        sql = f"UPDATE projects SET {', '.join(set_clauses)} WHERE id = ?"
        cursor.execute(sql, params)
        
        self.conn.commit()
        return cursor.rowcount > 0
    
    def create_session(self, project_id: str, started_at: datetime, ended_at: datetime,
                      notes: Optional[str] = None) -> Session:
        """Create a session attached to a workstream."""
        # Enforce workstream constraint
        self._enforce_workstream_constraint(project_id, "Sessions")
        
        if ended_at <= started_at:
            raise ValueError("Session end time must be after start time")
        
        session_id = str(uuid.uuid4())
        now = datetime.now()
        
        cursor = self.conn.cursor()
        cursor.execute("""
            INSERT INTO sessions (id, project_id, started_at, ended_at, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (session_id, project_id, started_at, ended_at, notes, now))
        
        self.conn.commit()
        
        return Session(
            id=session_id,
            project_id=project_id,
            started_at=started_at,
            ended_at=ended_at,
            notes=notes,
            created_at=now
        )
    
    def reassign_session(self, session_id: str, to_project_id: str, from_project_id: Optional[str] = None,
                        actor: str = "user", reason: Optional[str] = None) -> Session:
        """
        Reassign a session to a different workstream with audit trail.
        
        Args:
            session_id: Session to reassign
            to_project_id: Target workstream
            from_project_id: Expected current project (for idempotency)
            actor: Who initiated the reassignment ('user', 'ai', 'rule')
            reason: Optional reason for reassignment
        """
        # Enforce workstream constraint for target
        self._enforce_workstream_constraint(to_project_id, "Session reassignment target")
        
        # Get current session
        cursor = self.conn.cursor()
        cursor.execute("SELECT project_id FROM sessions WHERE id = ?", (session_id,))
        row = cursor.fetchone()
        if not row:
            raise ValueError(f"Session {session_id} not found")
        
        current_project_id = row['project_id']
        
        # Idempotency check
        if from_project_id and current_project_id != from_project_id:
            raise ValueError(f"Session is currently in {current_project_id}, not {from_project_id}")
        
        # Nothing to do if already in target project
        if current_project_id == to_project_id:
            return self.get_session(session_id)
        
        # Update session and create audit record in transaction
        cursor.execute("BEGIN")
        try:
            # Update session
            cursor.execute("""
                UPDATE sessions SET project_id = ? WHERE id = ?
            """, (to_project_id, session_id))
            
            # Create audit record
            audit_id = str(uuid.uuid4())
            cursor.execute("""
                INSERT INTO session_project_events (id, session_id, from_project_id, to_project_id, actor, reason)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (audit_id, session_id, current_project_id, to_project_id, actor, reason))
            
            cursor.execute("COMMIT")
        except Exception as e:
            cursor.execute("ROLLBACK")
            raise e
        
        return self.get_session(session_id)
    
    def get_session(self, session_id: str) -> Optional[Session]:
        """Get a session by ID."""
        cursor = self.conn.cursor()
        cursor.execute("""
            SELECT id, project_id, started_at, ended_at, notes, created_at
            FROM sessions WHERE id = ?
        """, (session_id,))
        
        row = cursor.fetchone()
        if not row:
            return None
        
        return Session(
            id=row['id'],
            project_id=row['project_id'], 
            started_at=row['started_at'],
            ended_at=row['ended_at'],
            notes=row['notes'],
            created_at=row['created_at']
        )
    
    def get_project_rollup(self, parent_id: str, window_days: int = 30) -> ProjectRollup:
        """Get aggregated analytics for a parent project using optimized SQL view."""
        parent = self.get_project(parent_id)
        if not parent or not parent.is_parent:
            raise ValueError("Project not found or is not a parent")
        
        cursor = self.conn.cursor()
        
        # Use the optimized rollup view
        cursor.execute("""
            SELECT 
                project_id, total_sessions, total_hours, hours_this_week, 
                hours_last_week, sessions_this_week, last_session_date,
                workstream_breakdown_json
            FROM v_parent_project_rollups 
            WHERE project_id = ?
        """, (parent_id,))
        
        row = cursor.fetchone()
        
        if not row:
            # Parent exists but has no sessions
            return ProjectRollup(
                project_id=parent_id,
                total_hours=0,
                hours_this_week=0,
                hours_last_week=0,
                total_sessions=0,
                sessions_this_week=0,
                last_session_date=None,
                workstream_breakdown={}
            )
        
        # Parse JSON workstream breakdown
        import json
        try:
            workstream_breakdown = json.loads(row['workstream_breakdown_json'])
        except (json.JSONDecodeError, TypeError):
            workstream_breakdown = {}
        
        return ProjectRollup(
            project_id=row['project_id'],
            total_hours=float(row['total_hours']),
            hours_this_week=float(row['hours_this_week']),
            hours_last_week=float(row['hours_last_week']),
            total_sessions=int(row['total_sessions']),
            sessions_this_week=int(row['sessions_this_week']),
            last_session_date=date.fromisoformat(row['last_session_date']) if row['last_session_date'] else None,
            workstream_breakdown=workstream_breakdown
        )
    
    def archive_project(self, project_id: str, force_archive_children: bool = False) -> bool:
        """
        Soft delete a project by setting status to archived.
        
        Args:
            project_id: Project to archive
            force_archive_children: If True, archive all children when archiving parent
        """
        project = self.get_project(project_id)
        if not project:
            return False
        
        cursor = self.conn.cursor()
        
        # If archiving a parent, check for active children
        if project.is_parent and not force_archive_children:
            cursor.execute("""
                SELECT COUNT(*) as active_children 
                FROM projects 
                WHERE parent_id = ? AND status = ?
            """, (project_id, ProjectStatus.ACTIVE.value))
            
            active_children = cursor.fetchone()['active_children']
            if active_children > 0:
                raise ValueError(f"Cannot archive parent project with {active_children} active workstreams. Use force_archive_children=True or archive workstreams first.")
        
        # Archive the project (and children if requested)
        try:
            cursor.execute("BEGIN")
            
            rows_updated = 0
            if project.is_parent and force_archive_children:
                # Archive all children first
                cursor.execute("""
                    UPDATE projects SET status = ?, updated_at = CURRENT_TIMESTAMP 
                    WHERE parent_id = ?
                """, (ProjectStatus.ARCHIVED.value, project_id))
                rows_updated += cursor.rowcount
            
            # Archive the target project
            cursor.execute("""
                UPDATE projects SET status = ?, updated_at = CURRENT_TIMESTAMP 
                WHERE id = ?
            """, (ProjectStatus.ARCHIVED.value, project_id))
            rows_updated += cursor.rowcount
            
            cursor.execute("COMMIT")
            return rows_updated > 0
            
        except Exception as e:
            cursor.execute("ROLLBACK")
            raise e
    
    def create_milestone(self, project_id: str, title: str, order_index: int = 0, 
                        estimated_hours: Optional[float] = None) -> str:
        """Create a milestone attached to a parent project."""
        # Enforce parent constraint
        self._enforce_parent_constraint(project_id, "Milestones")
        
        milestone_id = str(uuid.uuid4())
        cursor = self.conn.cursor()
        cursor.execute("""
            INSERT INTO milestones (id, project_id, title, order_index, estimated_hours)
            VALUES (?, ?, ?, ?, ?)
        """, (milestone_id, project_id, title, order_index, estimated_hours))
        
        self.conn.commit()
        return milestone_id
    
    def create_next_step(self, project_id: str, text: str) -> str:
        """Create a next step attached to a workstream."""
        # Enforce workstream constraint
        self._enforce_workstream_constraint(project_id, "Next steps")
        
        step_id = str(uuid.uuid4())
        cursor = self.conn.cursor()
        cursor.execute("""
            INSERT INTO next_steps (id, project_id, text)
            VALUES (?, ?, ?)
        """, (step_id, project_id, text))
        
        self.conn.commit()
        return step_id
    
    def undo_session_reassignment(self, audit_event_id: str, actor: str = "user") -> bool:
        """
        Undo a session reassignment within the undo window.
        
        Args:
            audit_event_id: ID of the session_project_events record to undo
            actor: Who is performing the undo operation
        """
        cursor = self.conn.cursor()
        
        # Get the audit event details
        cursor.execute("""
            SELECT session_id, from_project_id, to_project_id, created_at
            FROM session_project_events 
            WHERE id = ?
        """, (audit_event_id,))
        
        event = cursor.fetchone()
        if not event:
            raise ValueError("Audit event not found")
        
        # Check if within 10-minute undo window
        event_time = datetime.fromisoformat(event['created_at'])
        now = datetime.now()
        undo_window = timedelta(minutes=10)
        
        if now - event_time > undo_window:
            raise ValueError("Undo window expired (10 minutes)")
        
        # Get current session state
        current_session = self.get_session(event['session_id'])
        if not current_session:
            raise ValueError("Session not found")
        
        # Verify session is still in the "to" project
        if current_session.project_id != event['to_project_id']:
            raise ValueError("Session has been reassigned again, cannot undo")
        
        # Perform undo reassignment
        cursor.execute("BEGIN")
        try:
            # Move session back to original project
            cursor.execute("""
                UPDATE sessions SET project_id = ? WHERE id = ?
            """, (event['from_project_id'], event['session_id']))
            
            # Create undo audit record
            undo_audit_id = str(uuid.uuid4())
            cursor.execute("""
                INSERT INTO session_project_events 
                (id, session_id, from_project_id, to_project_id, actor, reason)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (undo_audit_id, event['session_id'], event['to_project_id'], 
                  event['from_project_id'], actor, f"Undo reassignment {audit_event_id}"))
            
            cursor.execute("COMMIT")
            return True
            
        except Exception as e:
            cursor.execute("ROLLBACK")
            raise e
    
    def can_archive_workstream(self, workstream_id: str) -> Tuple[bool, str]:
        """
        Check if a workstream can be archived (no active sessions).
        
        Returns:
            (can_archive: bool, reason: str)
        """
        self._enforce_workstream_constraint(workstream_id, "Archive check")
        
        cursor = self.conn.cursor()
        cursor.execute("""
            SELECT COUNT(*) as session_count 
            FROM sessions 
            WHERE project_id = ?
        """, (workstream_id,))
        
        session_count = cursor.fetchone()['session_count']
        
        if session_count > 0:
            return False, f"Cannot archive workstream with {session_count} existing sessions"
        
        return True, "Workstream can be archived"
    
    def add_idempotency_support(self, idempotency_key: str, project_id: str):
        """Store idempotency key mapping for duplicate request prevention."""
        # This would typically be implemented with Redis or a dedicated table
        # For now, we'll implement it in memory (not persistent across restarts)
        pass
    
    def _row_to_project(self, row) -> Project:
        """Convert database row to Project object."""
        category = ProjectCategory(row['category']) if row['category'] else None
        status = ProjectStatus(row['status'])
        
        return Project(
            id=row['id'],
            name=row['name'],
            parent_id=row['parent_id'],
            category=category,
            objective=row['objective'],
            description=row['description'],
            ai_summary=row['ai_summary'],
            status=status,
            estimated_hours=row['estimated_hours'],
            due_date=row['due_date'],
            created_at=row['created_at'],
            updated_at=row['updated_at']
        )
    
    def close(self):
        """Close database connection."""
        self.conn.close()

    # ===== SESSION ANALYSIS METHODS =====
    
    def create_session_analysis(
        self, 
        session_id: str, 
        analysis_data: Dict[str, Any]
    ) -> str:
        """Create a new session analysis record."""
        analysis_id = str(uuid.uuid4())
        now = datetime.now()
        
        # Get project info from session
        cursor = self.conn.cursor()
        cursor.execute("""
            SELECT s.project_id, p.parent_id 
            FROM sessions s 
            JOIN projects p ON s.project_id = p.id 
            WHERE s.id = ?
        """, (session_id,))
        
        session_info = cursor.fetchone()
        if not session_info:
            raise ValueError(f"Session {session_id} not found")
        
        project_id = session_info['project_id']
        parent_project_id = session_info['parent_id']
        
        # Create analysis date from session start time
        cursor.execute("SELECT started_at FROM sessions WHERE id = ?", (session_id,))
        session_start = cursor.fetchone()['started_at']
        if isinstance(session_start, str):
            session_date = datetime.fromisoformat(session_start).date()
        else:
            session_date = session_start.date()
        
        cursor.execute("""
            INSERT INTO session_analyses (
                id, session_id, project_id, parent_project_id,
                summary, detailed_analysis, key_insights, extracted_keywords,
                sentiment_score, productivity_score, focus_score,
                technical_decisions, code_patterns_identified, bugs_resolved, features_implemented,
                model_version, model_temperature, confidence_score,
                processing_time_ms, token_count, analysis_date,
                generated_at, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            analysis_id, session_id, project_id, parent_project_id,
            analysis_data['summary'],
            analysis_data.get('detailed_analysis'),
            json.dumps(analysis_data.get('key_insights', [])),
            json.dumps(analysis_data.get('extracted_keywords', [])),
            analysis_data.get('sentiment_score'),
            analysis_data.get('productivity_score'),
            analysis_data.get('focus_score'),
            json.dumps(analysis_data.get('technical_decisions', [])),
            json.dumps(analysis_data.get('code_patterns_identified', [])),
            json.dumps(analysis_data.get('bugs_resolved', [])),
            json.dumps(analysis_data.get('features_implemented', [])),
            analysis_data['model_version'],
            analysis_data.get('model_temperature', 0.7),
            analysis_data['confidence_score'],
            analysis_data.get('processing_time_ms'),
            analysis_data.get('token_count'),
            session_date,
            now, now
        ))
        
        self.conn.commit()
        return analysis_id
    
    def get_session_analysis(self, session_id: str) -> Optional[SessionAnalysis]:
        """Get the latest analysis for a session."""
        cursor = self.conn.cursor()
        cursor.execute("""
            SELECT * FROM session_analyses 
            WHERE session_id = ? AND is_stale = FALSE
            ORDER BY generated_at DESC 
            LIMIT 1
        """, (session_id,))
        
        row = cursor.fetchone()
        if not row:
            return None
        
        return SessionAnalysis(
            id=row['id'],
            session_id=row['session_id'],
            project_id=row['project_id'],
            parent_project_id=row['parent_project_id'],
            summary=row['summary'],
            detailed_analysis=row['detailed_analysis'],
            key_insights=row['key_insights'],
            extracted_keywords=row['extracted_keywords'],
            sentiment_score=row['sentiment_score'],
            productivity_score=row['productivity_score'],
            focus_score=row['focus_score'],
            technical_decisions=row['technical_decisions'],
            code_patterns_identified=row['code_patterns_identified'],
            bugs_resolved=row['bugs_resolved'],
            features_implemented=row['features_implemented'],
            model_version=row['model_version'],
            model_temperature=row['model_temperature'],
            confidence_score=row['confidence_score'],
            processing_time_ms=row['processing_time_ms'],
            token_count=row['token_count'],
            analysis_date=date.fromisoformat(row['analysis_date']) if isinstance(row['analysis_date'], str) else row['analysis_date'],
            week_number=row['week_number'],
            month_number=row['month_number'],
            quarter=row['quarter'],
            is_stale=bool(row['is_stale']),
            regeneration_trigger=row['regeneration_trigger'],
            previous_version_id=row['previous_version_id'],
            generated_at=datetime.fromisoformat(row['generated_at']) if isinstance(row['generated_at'], str) else row['generated_at'],
            expires_at=datetime.fromisoformat(row['expires_at']) if row['expires_at'] and isinstance(row['expires_at'], str) else row['expires_at'],
            created_at=datetime.fromisoformat(row['created_at']) if isinstance(row['created_at'], str) else row['created_at'],
            updated_at=datetime.fromisoformat(row['updated_at']) if isinstance(row['updated_at'], str) else row['updated_at']
        )
    
    def get_project_session_analyses(
        self, 
        project_id: str, 
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        include_stale: bool = False
    ) -> List[SessionAnalysis]:
        """Get session analyses for a project within a date range."""
        cursor = self.conn.cursor()
        
        query = "SELECT * FROM session_analyses WHERE project_id = ?"
        params = [project_id]
        
        if not include_stale:
            query += " AND is_stale = FALSE"
        
        if start_date:
            query += " AND analysis_date >= ?"
            params.append(start_date.isoformat())
        
        if end_date:
            query += " AND analysis_date <= ?"
            params.append(end_date.isoformat())
        
        query += " ORDER BY analysis_date DESC"
        
        cursor.execute(query, params)
        rows = cursor.fetchall()
        
        analyses = []
        for row in rows:
            analyses.append(SessionAnalysis(
                id=row['id'],
                session_id=row['session_id'],
                project_id=row['project_id'],
                parent_project_id=row['parent_project_id'],
                summary=row['summary'],
                detailed_analysis=row['detailed_analysis'],
                key_insights=row['key_insights'],
                extracted_keywords=row['extracted_keywords'],
                sentiment_score=row['sentiment_score'],
                productivity_score=row['productivity_score'],
                focus_score=row['focus_score'],
                technical_decisions=row['technical_decisions'],
                code_patterns_identified=row['code_patterns_identified'],
                bugs_resolved=row['bugs_resolved'],
                features_implemented=row['features_implemented'],
                model_version=row['model_version'],
                model_temperature=row['model_temperature'],
                confidence_score=row['confidence_score'],
                processing_time_ms=row['processing_time_ms'],
                token_count=row['token_count'],
                analysis_date=date.fromisoformat(row['analysis_date']) if isinstance(row['analysis_date'], str) else row['analysis_date'],
                week_number=row['week_number'],
                month_number=row['month_number'],
                quarter=row['quarter'],
                is_stale=bool(row['is_stale']),
                regeneration_trigger=row['regeneration_trigger'],
                previous_version_id=row['previous_version_id'],
                generated_at=datetime.fromisoformat(row['generated_at']) if isinstance(row['generated_at'], str) else row['generated_at'],
                expires_at=datetime.fromisoformat(row['expires_at']) if row['expires_at'] and isinstance(row['expires_at'], str) else row['expires_at'],
                created_at=datetime.fromisoformat(row['created_at']) if isinstance(row['created_at'], str) else row['created_at'],
                updated_at=datetime.fromisoformat(row['updated_at']) if isinstance(row['updated_at'], str) else row['updated_at']
            ))
        
        return analyses
    
    def mark_analyses_stale(self, project_id: str, reason: str = "manual_invalidation") -> int:
        """Mark all analyses for a project as stale."""
        cursor = self.conn.cursor()
        cursor.execute("""
            UPDATE session_analyses 
            SET is_stale = TRUE, regeneration_trigger = ?
            WHERE project_id = ? AND is_stale = FALSE
        """, (reason, project_id))
        
        affected_rows = cursor.rowcount
        self.conn.commit()
        return affected_rows

    # ===== PROJECT REPORT METHODS =====
    
    def create_project_report(
        self,
        project_id: str,
        report_data: Dict[str, Any]
    ) -> str:
        """Create a new project report."""
        report_id = str(uuid.uuid4())
        now = datetime.now()
        
        # Get parent project ID if this is a workstream
        cursor = self.conn.cursor()
        cursor.execute("SELECT parent_id FROM projects WHERE id = ?", (project_id,))
        project_info = cursor.fetchone()
        if not project_info:
            raise ValueError(f"Project {project_id} not found")
        
        parent_project_id = project_info['parent_id']
        
        # Generate cache key
        cache_key = f"{project_id}:{report_data['report_type']}:{report_data['period_start']}:{report_data['period_end']}"
        
        cursor.execute("""
            INSERT INTO project_reports (
                id, project_id, parent_project_id, report_type,
                period_start, period_end, period_label,
                executive_summary, detailed_report, metrics_snapshot,
                accomplishments, blockers, decisions_required, next_period_priorities,
                workstream_contributions, child_report_ids, rollup_metrics,
                model_version, confidence_score, data_completeness, generation_context,
                source_session_count, source_data_hours, cache_key,
                generated_at, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            report_id, project_id, parent_project_id, report_data['report_type'],
            report_data['period_start'], report_data['period_end'], report_data['period_label'],
            report_data['executive_summary'], report_data['detailed_report'],
            json.dumps(report_data.get('metrics_snapshot', {})),
            json.dumps(report_data.get('accomplishments', [])),
            json.dumps(report_data.get('blockers', [])),
            json.dumps(report_data.get('decisions_required', [])),
            json.dumps(report_data.get('next_period_priorities', [])),
            json.dumps(report_data.get('workstream_contributions', {})),
            json.dumps(report_data.get('child_report_ids', [])),
            json.dumps(report_data.get('rollup_metrics', {})),
            report_data['model_version'],
            report_data['confidence_score'],
            report_data['data_completeness'],
            json.dumps(report_data.get('generation_context', {})),
            report_data.get('source_session_count', 0),
            report_data.get('source_data_hours', 0.0),
            cache_key, now, now
        ))
        
        self.conn.commit()
        return report_id
    
    def get_project_reports(
        self,
        project_id: str,
        report_type: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        include_stale: bool = False
    ) -> List[ProjectReport]:
        """Get project reports with optional filtering."""
        cursor = self.conn.cursor()
        
        query = "SELECT * FROM project_reports WHERE project_id = ?"
        params = [project_id]
        
        if not include_stale:
            query += " AND is_stale = FALSE"
        
        if report_type:
            query += " AND report_type = ?"
            params.append(report_type)
        
        if start_date:
            query += " AND period_start >= ?"
            params.append(start_date.isoformat())
        
        if end_date:
            query += " AND period_end <= ?"
            params.append(end_date.isoformat())
        
        query += " ORDER BY period_end DESC"
        
        cursor.execute(query, params)
        rows = cursor.fetchall()
        
        reports = []
        for row in rows:
            reports.append(ProjectReport(
                id=row['id'],
                project_id=row['project_id'],
                parent_project_id=row['parent_project_id'],
                report_type=row['report_type'],
                period_start=date.fromisoformat(row['period_start']) if isinstance(row['period_start'], str) else row['period_start'],
                period_end=date.fromisoformat(row['period_end']) if isinstance(row['period_end'], str) else row['period_end'],
                period_label=row['period_label'],
                executive_summary=row['executive_summary'],
                detailed_report=row['detailed_report'],
                metrics_snapshot=row['metrics_snapshot'],
                accomplishments=row['accomplishments'],
                blockers=row['blockers'],
                decisions_required=row['decisions_required'],
                next_period_priorities=row['next_period_priorities'],
                workstream_contributions=row['workstream_contributions'],
                child_report_ids=row['child_report_ids'],
                rollup_metrics=row['rollup_metrics'],
                model_version=row['model_version'],
                confidence_score=row['confidence_score'],
                data_completeness=row['data_completeness'],
                generation_context=row['generation_context'],
                source_session_count=row['source_session_count'],
                source_data_hours=row['source_data_hours'],
                cache_key=row['cache_key'],
                is_draft=bool(row['is_draft']),
                is_stale=bool(row['is_stale']),
                regeneration_reason=row['regeneration_reason'],
                expires_at=datetime.fromisoformat(row['expires_at']) if row['expires_at'] and isinstance(row['expires_at'], str) else row['expires_at'],
                user_feedback_score=row['user_feedback_score'],
                user_edits=row['user_edits'],
                view_count=row['view_count'],
                last_viewed_at=datetime.fromisoformat(row['last_viewed_at']) if row['last_viewed_at'] and isinstance(row['last_viewed_at'], str) else row['last_viewed_at'],
                generated_at=datetime.fromisoformat(row['generated_at']) if isinstance(row['generated_at'], str) else row['generated_at'],
                published_at=datetime.fromisoformat(row['published_at']) if row['published_at'] and isinstance(row['published_at'], str) else row['published_at'],
                created_at=datetime.fromisoformat(row['created_at']) if isinstance(row['created_at'], str) else row['created_at'],
                updated_at=datetime.fromisoformat(row['updated_at']) if isinstance(row['updated_at'], str) else row['updated_at']
            ))
        
        return reports
    
    def mark_reports_stale(self, project_id: str, reason: str = "manual_invalidation") -> int:
        """Mark all reports for a project as stale."""
        cursor = self.conn.cursor()
        cursor.execute("""
            UPDATE project_reports 
            SET is_stale = TRUE, regeneration_reason = ?
            WHERE project_id = ? AND is_stale = FALSE
        """, (reason, project_id))
        
        affected_rows = cursor.rowcount
        self.conn.commit()
        return affected_rows
    
    def cleanup_expired_cache(self) -> int:
        """Remove expired stale records to manage storage."""
        cursor = self.conn.cursor()
        
        # Clean up expired session analyses
        cursor.execute("""
            DELETE FROM session_analyses 
            WHERE expires_at < CURRENT_TIMESTAMP 
            AND is_stale = TRUE
            AND id NOT IN (
                SELECT previous_version_id 
                FROM session_analyses 
                WHERE previous_version_id IS NOT NULL
            )
        """)
        analyses_cleaned = cursor.rowcount
        
        # Clean up expired project reports
        cursor.execute("""
            DELETE FROM project_reports 
            WHERE expires_at < CURRENT_TIMESTAMP 
            AND is_stale = TRUE
        """)
        reports_cleaned = cursor.rowcount
        
        self.conn.commit()
        return analyses_cleaned + reports_cleaned


# Convenience function for creating database instance
def get_clean_database() -> CleanProjectDatabase:
    """Get a clean project database instance with fresh connection."""
    return CleanProjectDatabase()

# Thread-safe database connection manager
class ThreadSafeCleanProjectDatabase(CleanProjectDatabase):
    """
    Thread-safe version that creates a new connection per instance.
    Use this for API endpoints in multi-threaded environments.
    """
    
    def __init__(self, db_path: str = None):
        self.db_path = db_path
        # Ensure data directory exists
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        # Create a fresh connection for this instance
        self.conn = sqlite3.connect(
            db_path, 
            detect_types=sqlite3.PARSE_DECLTYPES
        )
        self.conn.row_factory = sqlite3.Row
        # Only set up schema once (check if tables exist)
        self._setup_schema_if_needed()
    
    def _setup_schema_if_needed(self):
        """Set up schema only if tables don't exist."""
        cursor = self.conn.cursor()
        cursor.execute("""
            SELECT COUNT(name) FROM sqlite_master 
            WHERE type='table' AND name='projects'
        """)
        
        if cursor.fetchone()[0] == 0:
            # Tables don't exist, set up schema
            self._setup_schema()

# Use thread-safe version for API dependency injection
def get_thread_safe_clean_database() -> ThreadSafeCleanProjectDatabase:
    """Get a thread-safe clean project database instance."""
    return ThreadSafeCleanProjectDatabase()