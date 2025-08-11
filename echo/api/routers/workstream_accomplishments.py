"""
CRUD API endpoints for workstream accomplishments.

This module provides FastAPI endpoints for managing workstream accomplishments
that are displayed in the project timeline visualization. These accomplishments
can be created manually or detected automatically by LLM analysis.
"""

from fastapi import APIRouter, HTTPException, Depends
from typing import List, Optional, Dict, Any
from datetime import date, datetime
from pydantic import BaseModel, Field, validator
from enum import Enum

from echo.clean_database_schema import get_thread_safe_clean_database, ThreadSafeCleanProjectDatabase
import uuid


class AccomplishmentType(str, Enum):
    """Valid accomplishment types for categorization."""
    MILESTONE = "milestone"
    FEATURE = "feature"
    IMPROVEMENT = "improvement"
    BREAKTHROUGH = "breakthrough"
    BUG_FIX = "bug_fix"
    REFACTOR = "refactor"


class AccomplishmentCreate(BaseModel):
    """Schema for creating a new accomplishment."""
    workstream_id: str = Field(..., description="ID of the workstream this accomplishment belongs to")
    date: date = Field(..., description="Date when the accomplishment occurred")
    title: str = Field(..., min_length=1, max_length=200, description="Brief title of the accomplishment")
    description: Optional[str] = Field(None, description="Detailed description of the accomplishment")
    type: AccomplishmentType = Field(AccomplishmentType.MILESTONE, description="Type of accomplishment")
    session_id: Optional[str] = Field(None, description="Optional session ID that led to this accomplishment")
    created_by_ai: bool = Field(False, description="Whether this accomplishment was detected by AI")
    confidence_score: Optional[float] = Field(None, ge=0.0, le=1.0, description="AI confidence score (0-1)")

    @validator('confidence_score')
    def validate_confidence_score(cls, v, values):
        """Confidence score should only be provided if created_by_ai is True."""
        if v is not None and not values.get('created_by_ai', False):
            raise ValueError("confidence_score can only be provided for AI-created accomplishments")
        return v


class AccomplishmentUpdate(BaseModel):
    """Schema for updating an existing accomplishment."""
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = None
    type: Optional[AccomplishmentType] = None
    date: Optional[date] = None


class AccomplishmentResponse(BaseModel):
    """Schema for accomplishment API responses."""
    id: str
    workstream_id: str
    date: date
    title: str
    description: Optional[str]
    type: AccomplishmentType
    session_id: Optional[str]
    created_by_ai: bool
    confidence_score: Optional[float]
    created_at: datetime
    updated_at: datetime


class BulkAccomplishmentCreate(BaseModel):
    """Schema for creating multiple accomplishments from AI detection."""
    accomplishments: List[AccomplishmentCreate]
    detection_session_info: Optional[Dict[str, Any]] = Field(
        None, 
        description="Metadata about the AI detection session (model, prompt version, etc.)"
    )


router = APIRouter(prefix="/api/workstreams", tags=["workstream-accomplishments"])


def get_database() -> ThreadSafeCleanProjectDatabase:
    """Dependency injection for database connection."""
    return get_thread_safe_clean_database()


@router.post("/{workstream_id}/accomplishments", response_model=AccomplishmentResponse)
async def create_accomplishment(
    workstream_id: str,
    accomplishment: AccomplishmentCreate,
    db: ThreadSafeCleanProjectDatabase = Depends(get_database)
):
    """Create a new accomplishment for a workstream."""
    try:
        # Validate workstream exists
        workstream = db.get_project(workstream_id)
        if not workstream:
            raise HTTPException(status_code=404, detail="Workstream not found")
        if not workstream.is_workstream:
            raise HTTPException(status_code=400, detail="Project ID must reference a workstream, not a parent project")
        
        # Override workstream_id from URL parameter for security
        accomplishment.workstream_id = workstream_id
        
        # Create accomplishment
        accomplishment_id = str(uuid.uuid4())
        now = datetime.now()
        
        cursor = db.conn.cursor()
        cursor.execute("""
            INSERT INTO workstream_accomplishments (
                id, workstream_id, date, title, description, type, 
                session_id, created_by_ai, confidence_score, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            accomplishment_id,
            accomplishment.workstream_id,
            accomplishment.date,
            accomplishment.title,
            accomplishment.description,
            accomplishment.type.value,
            accomplishment.session_id,
            accomplishment.created_by_ai,
            accomplishment.confidence_score,
            now,
            now
        ))
        db.conn.commit()
        
        # Return the created accomplishment
        return AccomplishmentResponse(
            id=accomplishment_id,
            workstream_id=accomplishment.workstream_id,
            date=accomplishment.date,
            title=accomplishment.title,
            description=accomplishment.description,
            type=accomplishment.type,
            session_id=accomplishment.session_id,
            created_by_ai=accomplishment.created_by_ai,
            confidence_score=accomplishment.confidence_score,
            created_at=now,
            updated_at=now
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create accomplishment: {str(e)}")
    finally:
        db.close()


@router.get("/{workstream_id}/accomplishments", response_model=List[AccomplishmentResponse])
async def get_workstream_accomplishments(
    workstream_id: str,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: ThreadSafeCleanProjectDatabase = Depends(get_database)
):
    """Get all accomplishments for a workstream, optionally filtered by date range."""
    try:
        # Validate workstream exists
        workstream = db.get_project(workstream_id)
        if not workstream:
            raise HTTPException(status_code=404, detail="Workstream not found")
        if not workstream.is_workstream:
            raise HTTPException(status_code=400, detail="Project ID must reference a workstream, not a parent project")
        
        cursor = db.conn.cursor()
        
        # Build query with optional date filtering
        query = """
            SELECT id, workstream_id, date, title, description, type,
                   session_id, created_by_ai, confidence_score, created_at, updated_at
            FROM workstream_accomplishments 
            WHERE workstream_id = ?
        """
        params = [workstream_id]
        
        if start_date:
            query += " AND date >= ?"
            params.append(start_date)
        if end_date:
            query += " AND date <= ?"
            params.append(end_date)
            
        query += " ORDER BY date DESC, created_at DESC"
        
        cursor.execute(query, params)
        rows = cursor.fetchall()
        
        accomplishments = []
        for row in rows:
            accomplishments.append(AccomplishmentResponse(
                id=row['id'],
                workstream_id=row['workstream_id'],
                date=row['date'],
                title=row['title'],
                description=row['description'],
                type=AccomplishmentType(row['type']),
                session_id=row['session_id'],
                created_by_ai=row['created_by_ai'],
                confidence_score=row['confidence_score'],
                created_at=row['created_at'],
                updated_at=row['updated_at']
            ))
        
        return accomplishments
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch accomplishments: {str(e)}")
    finally:
        db.close()


@router.put("/{workstream_id}/accomplishments/{accomplishment_id}", response_model=AccomplishmentResponse)
async def update_accomplishment(
    workstream_id: str,
    accomplishment_id: str,
    updates: AccomplishmentUpdate,
    db: ThreadSafeCleanProjectDatabase = Depends(get_database)
):
    """Update an existing accomplishment."""
    try:
        cursor = db.conn.cursor()
        
        # Check accomplishment exists and belongs to the workstream
        cursor.execute("""
            SELECT id, workstream_id, date, title, description, type,
                   session_id, created_by_ai, confidence_score, created_at, updated_at
            FROM workstream_accomplishments 
            WHERE id = ? AND workstream_id = ?
        """, (accomplishment_id, workstream_id))
        
        row = cursor.fetchone()
        if not row:
            raise HTTPException(
                status_code=404, 
                detail="Accomplishment not found or doesn't belong to this workstream"
            )
        
        # Build update query dynamically
        update_fields = []
        params = []
        
        if updates.title is not None:
            update_fields.append("title = ?")
            params.append(updates.title)
        if updates.description is not None:
            update_fields.append("description = ?")
            params.append(updates.description)
        if updates.type is not None:
            update_fields.append("type = ?")
            params.append(updates.type.value)
        if updates.date is not None:
            update_fields.append("date = ?")
            params.append(updates.date)
        
        if not update_fields:
            # No updates provided, return current state
            return AccomplishmentResponse(
                id=row['id'],
                workstream_id=row['workstream_id'],
                date=row['date'],
                title=row['title'],
                description=row['description'],
                type=AccomplishmentType(row['type']),
                session_id=row['session_id'],
                created_by_ai=row['created_by_ai'],
                confidence_score=row['confidence_score'],
                created_at=row['created_at'],
                updated_at=row['updated_at']
            )
        
        # Add updated_at to all updates
        update_fields.append("updated_at = CURRENT_TIMESTAMP")
        params.append(accomplishment_id)
        params.append(workstream_id)
        
        query = f"""
            UPDATE workstream_accomplishments 
            SET {', '.join(update_fields)}
            WHERE id = ? AND workstream_id = ?
        """
        
        cursor.execute(query, params)
        db.conn.commit()
        
        # Fetch and return updated accomplishment
        cursor.execute("""
            SELECT id, workstream_id, date, title, description, type,
                   session_id, created_by_ai, confidence_score, created_at, updated_at
            FROM workstream_accomplishments 
            WHERE id = ? AND workstream_id = ?
        """, (accomplishment_id, workstream_id))
        
        updated_row = cursor.fetchone()
        
        return AccomplishmentResponse(
            id=updated_row['id'],
            workstream_id=updated_row['workstream_id'],
            date=updated_row['date'],
            title=updated_row['title'],
            description=updated_row['description'],
            type=AccomplishmentType(updated_row['type']),
            session_id=updated_row['session_id'],
            created_by_ai=updated_row['created_by_ai'],
            confidence_score=updated_row['confidence_score'],
            created_at=updated_row['created_at'],
            updated_at=updated_row['updated_at']
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update accomplishment: {str(e)}")
    finally:
        db.close()


@router.delete("/{workstream_id}/accomplishments/{accomplishment_id}")
async def delete_accomplishment(
    workstream_id: str,
    accomplishment_id: str,
    db: ThreadSafeCleanProjectDatabase = Depends(get_database)
):
    """Delete an accomplishment."""
    try:
        cursor = db.conn.cursor()
        
        # Check if accomplishment exists and belongs to workstream
        cursor.execute("""
            SELECT COUNT(*) as count FROM workstream_accomplishments 
            WHERE id = ? AND workstream_id = ?
        """, (accomplishment_id, workstream_id))
        
        if cursor.fetchone()['count'] == 0:
            raise HTTPException(
                status_code=404, 
                detail="Accomplishment not found or doesn't belong to this workstream"
            )
        
        # Delete the accomplishment
        cursor.execute("""
            DELETE FROM workstream_accomplishments 
            WHERE id = ? AND workstream_id = ?
        """, (accomplishment_id, workstream_id))
        
        db.conn.commit()
        
        return {"message": "Accomplishment deleted successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete accomplishment: {str(e)}")
    finally:
        db.close()


@router.post("/{workstream_id}/accomplishments/bulk", response_model=List[AccomplishmentResponse])
async def create_bulk_accomplishments(
    workstream_id: str,
    bulk_request: BulkAccomplishmentCreate,
    db: ThreadSafeCleanProjectDatabase = Depends(get_database)
):
    """
    Create multiple accomplishments at once (typically from AI detection).
    
    This endpoint is designed for AI-powered accomplishment detection systems
    that analyze session logs and identify achievements in bulk.
    """
    try:
        # Validate workstream exists
        workstream = db.get_project(workstream_id)
        if not workstream:
            raise HTTPException(status_code=404, detail="Workstream not found")
        if not workstream.is_workstream:
            raise HTTPException(status_code=400, detail="Project ID must reference a workstream, not a parent project")
        
        if not bulk_request.accomplishments:
            raise HTTPException(status_code=400, detail="At least one accomplishment must be provided")
        
        created_accomplishments = []
        cursor = db.conn.cursor()
        
        cursor.execute("BEGIN TRANSACTION")
        
        try:
            for accomplishment in bulk_request.accomplishments:
                # Override workstream_id for security
                accomplishment.workstream_id = workstream_id
                
                accomplishment_id = str(uuid.uuid4())
                now = datetime.now()
                
                cursor.execute("""
                    INSERT INTO workstream_accomplishments (
                        id, workstream_id, date, title, description, type, 
                        session_id, created_by_ai, confidence_score, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    accomplishment_id,
                    accomplishment.workstream_id,
                    accomplishment.date,
                    accomplishment.title,
                    accomplishment.description,
                    accomplishment.type.value,
                    accomplishment.session_id,
                    accomplishment.created_by_ai,
                    accomplishment.confidence_score,
                    now,
                    now
                ))
                
                created_accomplishments.append(AccomplishmentResponse(
                    id=accomplishment_id,
                    workstream_id=accomplishment.workstream_id,
                    date=accomplishment.date,
                    title=accomplishment.title,
                    description=accomplishment.description,
                    type=accomplishment.type,
                    session_id=accomplishment.session_id,
                    created_by_ai=accomplishment.created_by_ai,
                    confidence_score=accomplishment.confidence_score,
                    created_at=now,
                    updated_at=now
                ))
            
            cursor.execute("COMMIT")
            
        except Exception as e:
            cursor.execute("ROLLBACK")
            raise e
        
        return created_accomplishments
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create bulk accomplishments: {str(e)}")
    finally:
        db.close()


@router.get("/{workstream_id}/accomplishments/timeline")
async def get_accomplishments_timeline(
    workstream_id: str,
    months: int = 4,
    db: ThreadSafeCleanProjectDatabase = Depends(get_database)
):
    """
    Get accomplishments formatted for timeline visualization.
    
    Returns accomplishments with calendar positioning data for the frontend
    timeline component. Includes empty dates for proper spacing.
    """
    try:
        # Validate workstream
        workstream = db.get_project(workstream_id)
        if not workstream:
            raise HTTPException(status_code=404, detail="Workstream not found")
        if not workstream.is_workstream:
            raise HTTPException(status_code=400, detail="Project ID must reference a workstream, not a parent project")
        
        # Calculate date range
        end_date = date.today()
        start_date = date(end_date.year, end_date.month - months + 1, 1) if end_date.month > months else date(end_date.year - 1, end_date.month - months + 13, 1)
        
        cursor = db.conn.cursor()
        cursor.execute("""
            SELECT id, date, title, description, type, session_id, 
                   created_by_ai, confidence_score
            FROM workstream_accomplishments 
            WHERE workstream_id = ? AND date >= ? AND date <= ?
            ORDER BY date ASC
        """, (workstream_id, start_date, end_date))
        
        rows = cursor.fetchall()
        
        # Calculate total timeline width (8px per day as per frontend)
        total_days = (end_date - start_date).days + 1
        
        timeline_data = {
            "start_date": start_date.isoformat(),
            "end_date": end_date.isoformat(),
            "total_days": total_days,
            "timeline_width": max(600, total_days * 8),
            "accomplishments": []
        }
        
        for row in rows:
            accomplishment_date = row['date'] if isinstance(row['date'], date) else date.fromisoformat(row['date'])
            days_from_start = (accomplishment_date - start_date).days
            
            timeline_data["accomplishments"].append({
                "id": row['id'],
                "date": accomplishment_date.isoformat(),
                "title": row['title'],
                "description": row['description'],
                "type": row['type'],
                "session_id": row['session_id'],
                "created_by_ai": row['created_by_ai'],
                "confidence_score": row['confidence_score'],
                "position_left": days_from_start * 8,  # 8px per day
                "days_from_start": days_from_start
            })
        
        return timeline_data
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate timeline data: {str(e)}")
    finally:
        db.close()