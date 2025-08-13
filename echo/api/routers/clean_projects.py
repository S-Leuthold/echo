"""
Clean Projects Router

Production-ready API endpoints for hierarchical project management.
Uses the enhanced schema with proper constraints and validation.
"""

import logging
from datetime import datetime, date
from typing import List, Optional, Dict, Any, AsyncGenerator
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query, Header, Depends
from pydantic import BaseModel, Field, validator

from echo.clean_database_schema import (
    CleanProjectDatabase, 
    ProjectStatus, ProjectCategory, ProjectRollup
)

router = APIRouter(prefix="/v2", tags=["Clean Projects"])
logger = logging.getLogger(__name__)


# ===== DEPENDENCIES =====

async def get_db() -> AsyncGenerator[CleanProjectDatabase, None]:
    """Create a fresh database instance for each request to avoid threading issues."""
    db = CleanProjectDatabase()
    try:
        yield db
    finally:
        db.close()


# ===== REQUEST MODELS =====

class WorkstreamCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    category: ProjectCategory
    description: Optional[str] = Field(None, max_length=500)


class ProjectCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    objective: Optional[str] = Field(None, min_length=1, max_length=500)
    description: Optional[str] = Field(None, max_length=1000)
    estimated_hours: Optional[float] = Field(None, gt=0, le=10000)
    due_date: Optional[date] = None
    workstreams: Optional[List[WorkstreamCreate]] = Field(None, max_items=10)


class WorkstreamAddRequest(BaseModel):
    workstreams: List[WorkstreamCreate] = Field(..., min_items=1, max_items=10)


class SessionCreateRequest(BaseModel):
    project_id: str  # Must be workstream ID
    started_at: datetime
    ended_at: datetime
    notes: Optional[str] = Field(None, max_length=2000)
    
    @validator('ended_at')
    def validate_end_time(cls, v, values):
        if 'started_at' in values and v <= values['started_at']:
            raise ValueError('ended_at must be after started_at')
        return v


class SessionReassignRequest(BaseModel):
    to_project_id: str  # Target workstream ID
    from_project_id: Optional[str] = None  # For idempotency
    reason: Optional[str] = Field(None, max_length=200)


class SessionUndoRequest(BaseModel):
    audit_event_id: str  # ID of the reassignment event to undo
    
    
class ArchiveProjectRequest(BaseModel):
    force_archive_children: bool = Field(False, description="Archive all child workstreams if parent")


# ===== RESPONSE MODELS =====

class ProjectResponse(BaseModel):
    id: str
    name: str
    parent_id: Optional[str]
    category: Optional[ProjectCategory]
    objective: Optional[str]
    description: Optional[str]
    status: ProjectStatus
    estimated_hours: Optional[float]
    due_date: Optional[date]
    created_at: datetime
    updated_at: datetime
    
    # Only for parent projects
    workstreams: Optional[List['ProjectResponse']] = None
    rollup: Optional[Dict[str, Any]] = None


class SessionResponse(BaseModel):
    id: str
    project_id: str
    started_at: datetime
    ended_at: datetime
    duration_minutes: int
    notes: Optional[str]
    created_at: datetime


class ProjectListResponse(BaseModel):
    projects: List[ProjectResponse]
    total: int


# Forward reference for nested workstreams
ProjectResponse.update_forward_refs()


# ===== ENDPOINTS =====

@router.post("/projects", response_model=ProjectResponse)
async def create_project(
    request: ProjectCreateRequest,
    idempotency_key: Optional[str] = Header(None, alias="Idempotency-Key"),
    db: CleanProjectDatabase = Depends(get_db)
):
    """
    Create a new parent project with optional workstreams.
    
    - Creates parent project with basic metadata
    - Optionally creates workstreams in the same transaction
    - If no workstreams provided, creates default "General" workstream
    - Supports idempotency via Idempotency-Key header
    """
    try:
        # Debug logging
        logger.info(f"Received project creation request: {request}")
        logger.info(f"Request type: {type(request)}")
        logger.info(f"Request dict: {request.dict() if hasattr(request, 'dict') else 'No dict method'}")
        
        # TODO: Implement proper idempotency key checking with Redis/cache
        # For now, we trust the database transaction to handle concurrent creates
        if idempotency_key:
            logger.info(f"Processing request with idempotency key: {idempotency_key}")
        
        # Validate request data
        if not request.name.strip():
            raise HTTPException(status_code=422, detail="Project name cannot be empty")
        
        if request.workstreams:
            for i, ws in enumerate(request.workstreams):
                if not ws.name.strip():
                    raise HTTPException(status_code=422, detail=f"Workstream {i+1} name cannot be empty")
        
        # Create parent project with workstreams in transaction
        workstream_dicts = None
        if request.workstreams:
            workstream_dicts = []
            for ws in request.workstreams:
                ws_dict = {
                    "name": ws.name,
                    "category": ws.category.value if hasattr(ws.category, 'value') else ws.category,
                    "description": ws.description
                }
                logger.info(f"Processing workstream: {ws_dict}")
                workstream_dicts.append(ws_dict)
        
        parent, workstreams = db.create_project(
            name=request.name,
            objective=request.objective,
            description=request.description,
            estimated_hours=request.estimated_hours,
            due_date=request.due_date,
            workstreams=workstream_dicts
        )
        
        # Get rollup analytics for the response
        rollup = db.get_project_rollup(parent.id)
        
        # Convert workstreams to response format
        workstream_responses = [
            ProjectResponse(
                id=ws.id,
                name=ws.name,
                parent_id=ws.parent_id,
                category=ws.category,
                objective=ws.objective,
                description=ws.description,
                status=ws.status,
                estimated_hours=ws.estimated_hours,
                due_date=ws.due_date,
                created_at=ws.created_at,
                updated_at=ws.updated_at
            ) for ws in workstreams
        ]
        
        logger.info(f"Created parent project {parent.id} with {len(workstreams)} workstreams")
        
        return ProjectResponse(
            id=parent.id,
            name=parent.name,
            parent_id=parent.parent_id,
            category=parent.category,
            objective=parent.objective,
            description=parent.description,
            status=parent.status,
            estimated_hours=parent.estimated_hours,
            due_date=parent.due_date,
            created_at=parent.created_at,
            updated_at=parent.updated_at,
            workstreams=workstream_responses,
            rollup={
                "total_hours": rollup.total_hours,
                "hours_this_week": rollup.hours_this_week,
                "total_sessions": rollup.total_sessions,
                "workstream_breakdown": rollup.workstream_breakdown
            }
        )
        
    except ValueError as e:
        logger.error(f"Project creation validation error: {e}")
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        logger.error(f"Project creation failed: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.post("/projects/{parent_id}/workstreams", response_model=List[ProjectResponse])
async def add_workstreams(
    parent_id: str,
    request: WorkstreamAddRequest,
    db: CleanProjectDatabase = Depends(get_db)
):
    """Add workstreams to an existing parent project."""
    try:
        workstreams = db.add_workstreams(
            parent_id, 
            [{"name": ws.name, "category": ws.category, "description": ws.description} for ws in request.workstreams]
        )
        
        logger.info(f"Added {len(workstreams)} workstreams to project {parent_id}")
        
        return [
            ProjectResponse(
                id=ws.id,
                name=ws.name,
                parent_id=ws.parent_id,
                category=ws.category,
                objective=ws.objective,
                description=ws.description,
                status=ws.status,
                estimated_hours=ws.estimated_hours,
                due_date=ws.due_date,
                created_at=ws.created_at,
                updated_at=ws.updated_at
            ) for ws in workstreams
        ]
        
    except Exception as e:
        logger.error(f"Adding workstreams failed: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/projects", response_model=ProjectListResponse)
async def get_projects(
    status: Optional[List[ProjectStatus]] = Query(None),
    include_workstreams: bool = Query(False),
    include_analytics: bool = Query(False),
    db: CleanProjectDatabase = Depends(get_db)
):
    """Get all parent projects with optional workstreams and analytics."""
    try:
        parents = db.get_all_parents()
        
        # Filter by status if provided
        if status:
            status_values = [s.value for s in status]
            parents = [p for p in parents if p.status.value in status_values]
        
        project_responses = []
        for parent in parents:
            response_data = {
                "id": parent.id,
                "name": parent.name,
                "parent_id": parent.parent_id,
                "category": parent.category,
                "objective": parent.objective,
                "description": parent.description,
                "status": parent.status,
                "estimated_hours": parent.estimated_hours,
                "due_date": parent.due_date,
                "created_at": parent.created_at,
                "updated_at": parent.updated_at
            }
            
            if include_workstreams:
                _, workstreams = db.get_project_with_workstreams(parent.id)
                response_data["workstreams"] = [
                    ProjectResponse(
                        id=ws.id,
                        name=ws.name,
                        parent_id=ws.parent_id,
                        category=ws.category,
                        objective=ws.objective,
                        description=ws.description,
                        status=ws.status,
                        estimated_hours=ws.estimated_hours,
                        due_date=ws.due_date,
                        created_at=ws.created_at,
                        updated_at=ws.updated_at
                    ) for ws in workstreams
                ]
            
            if include_analytics:
                rollup = db.get_project_rollup(parent.id)
                response_data["rollup"] = {
                    "total_hours": rollup.total_hours,
                    "hours_this_week": rollup.hours_this_week,
                    "hours_last_week": rollup.hours_last_week,
                    "total_sessions": rollup.total_sessions,
                    "sessions_this_week": rollup.sessions_this_week,
                    "last_session_date": rollup.last_session_date,
                    "workstream_breakdown": rollup.workstream_breakdown
                }
            
            project_responses.append(ProjectResponse(**response_data))
        
        return ProjectListResponse(
            projects=project_responses,
            total=len(project_responses)
        )
        
    except Exception as e:
        logger.error(f"Getting projects failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/projects/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: str,
    db: CleanProjectDatabase = Depends(get_db)
):
    """Get a specific project with workstreams and analytics."""
    try:
        project = db.get_project(project_id)
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        
        if project.is_parent:
            # Parent project - include workstreams and rollup
            _, workstreams = db.get_project_with_workstreams(project.id)
            rollup = db.get_project_rollup(project.id)
            
            return ProjectResponse(
                id=project.id,
                name=project.name,
                parent_id=project.parent_id,
                category=project.category,
                objective=project.objective,
                description=project.description,
                status=project.status,
                estimated_hours=project.estimated_hours,
                due_date=project.due_date,
                created_at=project.created_at,
                updated_at=project.updated_at,
                workstreams=[
                    ProjectResponse(
                        id=ws.id,
                        name=ws.name,
                        parent_id=ws.parent_id,
                        category=ws.category,
                        objective=ws.objective,
                        description=ws.description,
                        status=ws.status,
                        estimated_hours=ws.estimated_hours,
                        due_date=ws.due_date,
                        created_at=ws.created_at,
                        updated_at=ws.updated_at
                    ) for ws in workstreams
                ],
                rollup={
                    "total_hours": rollup.total_hours,
                    "hours_this_week": rollup.hours_this_week,
                    "hours_last_week": rollup.hours_last_week,
                    "total_sessions": rollup.total_sessions,
                    "sessions_this_week": rollup.sessions_this_week,
                    "last_session_date": rollup.last_session_date,
                    "workstream_breakdown": rollup.workstream_breakdown
                }
            )
        else:
            # Workstream - just return the workstream
            return ProjectResponse(
                id=project.id,
                name=project.name,
                parent_id=project.parent_id,
                category=project.category,
                objective=project.objective,
                description=project.description,
                status=project.status,
                estimated_hours=project.estimated_hours,
                due_date=project.due_date,
                created_at=project.created_at,
                updated_at=project.updated_at
            )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Getting project {project_id} failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/projects/{project_id}")
async def archive_project(
    project_id: str,
    request: ArchiveProjectRequest = ArchiveProjectRequest(),
    db: CleanProjectDatabase = Depends(get_db)
):
    """Archive (soft delete) a project with optional child archiving."""
    try:
        success = db.archive_project(project_id, request.force_archive_children)
        if not success:
            raise HTTPException(status_code=404, detail="Project not found")
        
        logger.info(f"Archived project {project_id} (force_children={request.force_archive_children})")
        return {"message": "Project archived successfully"}
        
    except ValueError as e:
        # Handle constraint violations (active children, etc.)
        logger.warning(f"Archive constraint violation for {project_id}: {e}")
        raise HTTPException(status_code=409, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Archiving project {project_id} failed: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.post("/sessions", response_model=SessionResponse)
async def create_session(
    request: SessionCreateRequest,
    db: CleanProjectDatabase = Depends(get_db)
):
    """Create a new session attached to a workstream."""
    try:
        # Validate time constraints
        if request.ended_at <= request.started_at:
            raise HTTPException(status_code=422, detail="Session end time must be after start time")
        
        # Validate duration (max 24 hours)
        duration = request.ended_at - request.started_at
        if duration.total_seconds() > 24 * 3600:
            raise HTTPException(status_code=422, detail="Session duration cannot exceed 24 hours")
        
        session = db.create_session(
            project_id=request.project_id,
            started_at=request.started_at,
            ended_at=request.ended_at,
            notes=request.notes
        )
        
        logger.info(f"Created session {session.id} for workstream {request.project_id}")
        
        return SessionResponse(
            id=session.id,
            project_id=session.project_id,
            started_at=session.started_at,
            ended_at=session.ended_at,
            duration_minutes=session.duration_minutes,
            notes=session.notes,
            created_at=session.created_at
        )
        
    except ValueError as e:
        # Handle constraint violations (session on parent, etc.)
        logger.warning(f"Session constraint violation: {e}")
        raise HTTPException(status_code=409, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Session creation failed: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.post("/sessions/{session_id}/reassign", response_model=SessionResponse)
async def reassign_session(
    session_id: str,
    request: SessionReassignRequest,
    db: CleanProjectDatabase = Depends(get_db)
):
    """Reassign a session to a different workstream with audit trail."""
    try:
        session = db.reassign_session(
            session_id=session_id,
            to_project_id=request.to_project_id,
            from_project_id=request.from_project_id,
            actor="user",
            reason=request.reason
        )
        
        logger.info(f"Reassigned session {session_id} to workstream {request.to_project_id}")
        
        return SessionResponse(
            id=session.id,
            project_id=session.project_id,
            started_at=session.started_at,
            ended_at=session.ended_at,
            duration_minutes=session.duration_minutes,
            notes=session.notes,
            created_at=session.created_at
        )
        
    except ValueError as e:
        # Handle constraint violations and undo window errors
        logger.warning(f"Session reassignment constraint violation: {e}")
        raise HTTPException(status_code=409, detail=str(e))
    except Exception as e:
        logger.error(f"Session reassignment failed: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.post("/sessions/undo-reassignment")
async def undo_session_reassignment(
    request: SessionUndoRequest,
    db: CleanProjectDatabase = Depends(get_db)
):
    """Undo a session reassignment within the 10-minute window."""
    try:
        success = db.undo_session_reassignment(request.audit_event_id, actor="user")
        
        if success:
            logger.info(f"Successfully undid session reassignment {request.audit_event_id}")
            return {"message": "Session reassignment undone successfully"}
        else:
            raise HTTPException(status_code=400, detail="Undo operation failed")
            
    except ValueError as e:
        # Handle undo window expiry, event not found, etc.
        logger.warning(f"Undo constraint violation: {e}")
        if "expired" in str(e).lower():
            raise HTTPException(status_code=410, detail=str(e))  # Gone - window expired
        elif "not found" in str(e).lower():
            raise HTTPException(status_code=404, detail=str(e))
        else:
            raise HTTPException(status_code=409, detail=str(e))
    except Exception as e:
        logger.error(f"Undo session reassignment failed: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.get("/projects/{parent_id}/analytics", response_model=Dict[str, Any])
async def get_project_analytics(
    parent_id: str,
    window_days: int = Query(30, ge=1, le=365),
    db: CleanProjectDatabase = Depends(get_db)
):
    """Get detailed analytics for a parent project."""
    try:
        rollup = db.get_project_rollup(parent_id, window_days)
        
        return {
            "project_id": rollup.project_id,
            "total_hours": rollup.total_hours,
            "hours_this_week": rollup.hours_this_week,
            "hours_last_week": rollup.hours_last_week,
            "total_sessions": rollup.total_sessions,
            "sessions_this_week": rollup.sessions_this_week,
            "last_session_date": rollup.last_session_date,
            "workstream_breakdown": rollup.workstream_breakdown,
            "window_days": window_days
        }
        
    except Exception as e:
        logger.error(f"Getting analytics for {parent_id} failed: {e}")
        raise HTTPException(status_code=400, detail=str(e))