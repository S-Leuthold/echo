"""
Sessions Router

Endpoint for getting session information and recent session data.
"""

# Import DB initialization first to register datetime adapters
import echo.db_init

import logging
from typing import List, Optional
from datetime import datetime, timedelta

from fastapi import APIRouter, HTTPException, Query, Depends

from echo.api.models.response_models import SessionResponse
from echo.clean_database_schema import CleanProjectDatabase

router = APIRouter()
logger = logging.getLogger(__name__)


async def get_db():
    """Create database instance for request."""
    db = CleanProjectDatabase()
    try:
        yield db
    finally:
        db.close()


def safe_datetime_to_iso(dt_value):
    """Safely convert datetime value to ISO string, handling both str and datetime objects."""
    if isinstance(dt_value, str):
        return datetime.fromisoformat(dt_value).isoformat()
    elif hasattr(dt_value, 'isoformat'):
        return dt_value.isoformat()
    else:
        return str(dt_value)


@router.get("/sessions", response_model=List[SessionResponse])
async def get_sessions(
    limit: int = Query(100, ge=1, le=500, description="Maximum number of sessions to return"),
    days_back: int = Query(7, ge=1, le=90, description="Number of days back to search"),
    project_id: Optional[str] = Query(None, description="Filter by project or parent project ID"),
    db: CleanProjectDatabase = Depends(get_db)
):
    """Get recent sessions with optional filtering."""
    try:
        cursor = db.conn.cursor()
        
        # Build query with optional filters
        # Calculate cutoff date in Python to avoid timezone issues
        cutoff_date = (datetime.now() - timedelta(days=days_back)).isoformat()
        
        query = """
            SELECT s.id, s.project_id, s.started_at, s.ended_at, 
                   s.notes, s.minutes as duration_minutes, s.created_at,
                   COALESCE(p.name, 'Unknown Project') as project_name, 
                   pp.name as parent_project_name
            FROM sessions s
            LEFT JOIN projects p ON s.project_id = p.id
            LEFT JOIN projects pp ON p.parent_id = pp.id
            WHERE s.started_at > ?
        """
        params = [cutoff_date]
        
        if project_id:
            query += " AND (s.project_id = ? OR p.parent_id = ?)"
            params.extend([project_id, project_id])
        
        query += " ORDER BY s.started_at DESC LIMIT ?"
        params.append(limit)
        
        cursor.execute(query, params)
        rows = cursor.fetchall()
        
        sessions = []
        for row in rows:
            # Convert to ISO format for response
            started_at = safe_datetime_to_iso(row['started_at'])
            ended_at = safe_datetime_to_iso(row['ended_at'])
            created_at = safe_datetime_to_iso(row['created_at'])
            
            sessions.append(SessionResponse(
                id=row['id'],
                project_id=row['project_id'],
                started_at=started_at,
                ended_at=ended_at,
                duration_minutes=row['duration_minutes'] or 0,
                notes=row['notes'],
                created_at=created_at,
                project_name=row['project_name'],
                parent_project_name=row['parent_project_name']
            ))
        
        logger.info(f"Retrieved {len(sessions)} sessions (days_back={days_back}, limit={limit})")
        return sessions
        
    except Exception as e:
        logger.error(f"Error getting sessions: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/v2/projects/{project_id}/sessions", response_model=List[SessionResponse])
async def get_project_sessions(
    project_id: str,
    limit: int = Query(50, ge=1, le=200, description="Maximum number of sessions to return"),
    db: CleanProjectDatabase = Depends(get_db)
):
    """Get sessions for a specific project or parent project."""
    try:
        cursor = db.conn.cursor()
        
        # Check if project exists and get its type
        cursor.execute("SELECT parent_id, name FROM projects WHERE id = ?", (project_id,))
        project = cursor.fetchone()
        
        if not project:
            raise HTTPException(status_code=404, detail=f"Project {project_id} not found")
        
        if project['parent_id'] is None:
            # Parent project - get all workstream sessions
            query = """
                SELECT s.id, s.project_id, s.started_at, s.ended_at, 
                       s.notes, s.minutes as duration_minutes, s.created_at,
                       COALESCE(p.name, 'Unknown Project') as project_name, 
                       pp.name as parent_project_name
                FROM sessions s
                LEFT JOIN projects p ON s.project_id = p.id
                LEFT JOIN projects pp ON p.parent_id = pp.id
                WHERE pp.id = ?
                ORDER BY s.started_at DESC
                LIMIT ?
            """
            params = [project_id, limit]
        else:
            # Workstream - get direct sessions
            query = """
                SELECT s.id, s.project_id, s.started_at, s.ended_at, 
                       s.notes, s.minutes as duration_minutes, s.created_at,
                       COALESCE(p.name, 'Unknown Project') as project_name, 
                       pp.name as parent_project_name
                FROM sessions s
                LEFT JOIN projects p ON s.project_id = p.id
                LEFT JOIN projects pp ON p.parent_id = pp.id
                WHERE s.project_id = ?
                ORDER BY s.started_at DESC
                LIMIT ?
            """
            params = [project_id, limit]
        
        cursor.execute(query, params)
        rows = cursor.fetchall()
        
        sessions = []
        for row in rows:
            # Convert to ISO format for response
            started_at = safe_datetime_to_iso(row['started_at'])
            ended_at = safe_datetime_to_iso(row['ended_at'])
            created_at = safe_datetime_to_iso(row['created_at'])
            
            sessions.append(SessionResponse(
                id=row['id'],
                project_id=row['project_id'],
                started_at=started_at,
                ended_at=ended_at,
                duration_minutes=row['duration_minutes'] or 0,
                notes=row['notes'],
                created_at=created_at,
                project_name=row['project_name'],
                parent_project_name=row['parent_project_name']
            ))
        
        logger.info(f"Retrieved {len(sessions)} sessions for project {project_id}")
        return sessions
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting project sessions: {e}")
        raise HTTPException(status_code=500, detail=str(e))