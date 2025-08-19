"""
Reports Router

API endpoints for AI-powered project intelligence and report generation.
Provides session analysis, workstream summaries, and project reports.
"""

import logging
from datetime import datetime, date, timedelta
from typing import List, Optional, Dict, Any

from fastapi import APIRouter, Depends, HTTPException, Query, Path, BackgroundTasks
from fastapi.responses import JSONResponse

from echo.clean_database_schema import CleanProjectDatabase
from echo.claude_client import ClaudeClient
from echo.services.weekly_report_generator import WeeklyReportGenerator
from echo.api.models.intelligence_models import (
    ReportGenerationRequest, ProjectReportResponse, WeeklyReportRequest,
    IntelligenceHealthResponse, CacheInvalidationRequest, CacheInvalidationResponse,
    ReportType
)
from echo.config.database import DatabaseConfig


router = APIRouter()
logger = logging.getLogger(__name__)

# Service initialization - these will be dependency injected
def get_database() -> CleanProjectDatabase:
    """Get database instance."""
    # CleanProjectDatabase uses projects database by default
    return CleanProjectDatabase()

def get_claude_client() -> ClaudeClient:
    """Get Claude client instance."""
    return ClaudeClient()

def get_report_generator(
    db: CleanProjectDatabase = Depends(get_database),
    client: ClaudeClient = Depends(get_claude_client)
) -> WeeklyReportGenerator:
    """Get weekly report generator service."""
    return WeeklyReportGenerator(client, db)


# ===== WEEKLY REPORT ENDPOINTS =====

@router.post("/v2/workstreams/{workstream_id}/weekly-summary", response_model=ProjectReportResponse)
async def generate_workstream_summary(
    workstream_id: str = Path(..., description="ID of the workstream"),
    period_start: Optional[date] = Query(None, description="Start date (defaults to current week)"),
    period_end: Optional[date] = Query(None, description="End date (defaults to current week)"),
    force_regenerate: bool = Query(False, description="Force regeneration"),
    generator: WeeklyReportGenerator = Depends(get_report_generator)
):
    """
    Generate a weekly summary for a specific workstream.
    
    Aggregates session data for the workstream over the specified period
    and generates an AI-powered summary of progress, accomplishments, and insights.
    """
    try:
        # Calculate current week if dates not provided
        if period_start is None or period_end is None:
            today = date.today()
            days_since_monday = today.weekday()
            period_start = today - timedelta(days=days_since_monday)
            period_end = period_start + timedelta(days=6)
        
        report = await generator.generate_workstream_summary(
            workstream_id=workstream_id,
            period_start=period_start,
            period_end=period_end,
            force_regenerate=force_regenerate
        )
        
        logger.info(f"Generated workstream summary for {workstream_id}: {period_start} to {period_end}")
        return report
        
    except ValueError as e:
        logger.error(f"Invalid workstream summary request: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        logger.error(f"Workstream summary generation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected error generating workstream summary for {workstream_id}: {e}")
        raise HTTPException(status_code=500, detail="Workstream summary generation failed")


@router.post("/v2/projects/{project_id}/weekly-status", response_model=ProjectReportResponse)
async def generate_project_status(
    project_id: str = Path(..., description="ID of the project"),
    period_start: Optional[date] = Query(None, description="Start date (defaults to current week)"),
    period_end: Optional[date] = Query(None, description="End date (defaults to current week)"),
    force_regenerate: bool = Query(False, description="Force regeneration"),
    generator: WeeklyReportGenerator = Depends(get_report_generator)
):
    """
    Generate a weekly status report for a project.
    
    First generates/retrieves weekly summaries for all workstreams,
    then aggregates them with all project session data to create
    an executive-level project status report.
    """
    try:
        # Calculate current week if dates not provided
        if period_start is None or period_end is None:
            today = date.today()
            days_since_monday = today.weekday()
            period_start = today - timedelta(days=days_since_monday)
            period_end = period_start + timedelta(days=6)
        
        report = await generator.generate_project_report(
            project_id=project_id,
            period_start=period_start,
            period_end=period_end,
            force_regenerate=force_regenerate
        )
        
        logger.info(f"Generated project status for {project_id}: {period_start} to {period_end}")
        return report
        
    except ValueError as e:
        logger.error(f"Invalid project status request: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        logger.error(f"Project status generation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected error generating project status for {project_id}: {e}")
        raise HTTPException(status_code=500, detail="Project status generation failed")


@router.post("/v2/projects/{project_id}/reports/generate", response_model=ProjectReportResponse)
async def generate_project_report(
    project_id: str = Path(..., description="ID of the project"),
    request: ReportGenerationRequest = None,
    generator: WeeklyReportGenerator = Depends(get_report_generator)
):
    """
    Generate a comprehensive project report.
    Supports weekly status reports and workstream summaries.
    """
    try:
        # Use request data or infer from project
        if request is None:
            # Default to weekly report for last week
            end_date = date.today()
            start_date = end_date - timedelta(days=7)
            request = ReportGenerationRequest(
                project_id=project_id,
                report_type=ReportType.WEEKLY_STATUS,
                period_start=start_date,
                period_end=end_date
            )
        
        # Generate appropriate report type
        if request.report_type == ReportType.WEEKLY_STATUS:
            report = await generator.generate_project_report(
                project_id=project_id,
                period_start=request.period_start,
                period_end=request.period_end,
                force_regenerate=request.force_regenerate
            )
        elif request.report_type == ReportType.WORKSTREAM_SUMMARY:
            report = await generator.generate_workstream_summary(
                workstream_id=project_id,
                period_start=request.period_start,
                period_end=request.period_end,
                force_regenerate=request.force_regenerate
            )
        else:
            raise HTTPException(
                status_code=400, 
                detail=f"Report type {request.report_type} not supported"
            )
        
        logger.info(f"Generated {request.report_type} report for {project_id}")
        return report
        
    except ValueError as e:
        logger.error(f"Invalid report generation request: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        logger.error(f"Report generation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected error generating report for {project_id}: {e}")
        raise HTTPException(status_code=500, detail="Report generation failed")


@router.get("/v2/projects/{project_id}/reports/weekly", response_model=ProjectReportResponse)
async def get_weekly_report(
    project_id: str = Path(..., description="ID of the project"),
    week_start: Optional[date] = Query(None, description="Week start date (Monday)"),
    force_regenerate: bool = Query(False, description="Force regeneration"),
    generator: WeeklyReportGenerator = Depends(get_report_generator)
):
    """
    Get or generate weekly report for a project.
    If week_start is not provided, uses the most recent Monday.
    """
    try:
        # Calculate week boundaries if not provided
        if week_start is None:
            today = date.today()
            days_since_monday = today.weekday()
            week_start = today - timedelta(days=days_since_monday)
        
        # Validate week_start is a Monday
        if week_start.weekday() != 0:
            raise HTTPException(
                status_code=400, 
                detail="week_start must be a Monday"
            )
        
        week_end = week_start + timedelta(days=6)
        
        report = await generator.generate_project_report(
            project_id=project_id,
            period_start=week_start,
            period_end=week_end,
            force_regenerate=force_regenerate
        )
        
        logger.info(f"Retrieved weekly report for {project_id}: {week_start} to {week_end}")
        return report
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get weekly report for {project_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve weekly report")


@router.get("/v2/projects/{project_id}/reports", response_model=List[ProjectReportResponse])
async def list_project_reports(
    project_id: str = Path(..., description="ID of the project"),
    report_type: Optional[str] = Query(None, description="Filter by report type"),
    limit: int = Query(10, ge=1, le=50, description="Maximum number of reports"),
    db: CleanProjectDatabase = Depends(get_database),
    generator: WeeklyReportGenerator = Depends(get_report_generator)
):
    """
    List recent reports for a project.
    """
    try:
        # Get reports from database (without limit parameter)
        reports = db.get_project_reports(
            project_id=project_id,
            report_type=report_type
        )
        
        # Apply limit manually and convert to response models
        response_reports = []
        for report in reports[:limit]:
            response_reports.append(generator._convert_report_to_response(report))
        
        logger.info(f"Listed {len(response_reports)} reports for {project_id}")
        return response_reports
        
    except Exception as e:
        logger.error(f"Failed to list reports for {project_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to list reports")


# ===== CONVENIENCE ENDPOINTS =====

@router.post("/v2/projects/{project_id}/weekly-report", response_model=ProjectReportResponse)
async def generate_weekly_report(
    project_id: str = Path(..., description="ID of the project"),
    force_regenerate: bool = Query(False, description="Force regeneration"),
    week_start: Optional[date] = Query(None, description="Week start date (Monday)"),
    generator: WeeklyReportGenerator = Depends(get_report_generator)
):
    """
    Convenience endpoint for generating weekly reports with automatic date calculation.
    """
    try:
        # Use provided week_start or calculate current week
        if week_start is None:
            today = date.today()
            days_since_monday = today.weekday()
            week_start = today - timedelta(days=days_since_monday)
            
        week_end = week_start + timedelta(days=6)
        
        report = await generator.generate_project_report(
            project_id=project_id,
            period_start=week_start,
            period_end=week_end,
            force_regenerate=force_regenerate
        )
        
        return report
        
    except Exception as e:
        logger.error(f"Failed to generate weekly report for {project_id}: {e}")
        raise HTTPException(status_code=500, detail="Weekly report generation failed")


# ===== SYSTEM MANAGEMENT ENDPOINTS =====

@router.get("/intelligence/health", response_model=IntelligenceHealthResponse)
async def get_intelligence_health(
    db: CleanProjectDatabase = Depends(get_database)
):
    """
    Get health status of the intelligence system.
    """
    try:
        # Query system statistics
        cursor = db.conn.cursor()
        
        # Count analyses and reports
        analyses_count = cursor.execute("SELECT COUNT(*) FROM session_analyses").fetchone()[0]
        reports_count = cursor.execute("SELECT COUNT(*) FROM project_reports").fetchone()[0]
        stale_analyses = cursor.execute("SELECT COUNT(*) FROM session_analyses WHERE is_stale = TRUE").fetchone()[0]
        stale_reports = cursor.execute("SELECT COUNT(*) FROM project_reports WHERE is_stale = TRUE").fetchone()[0]
        
        # Calculate average processing times
        avg_analysis_time = cursor.execute(
            "SELECT AVG(processing_time_ms) FROM session_analyses WHERE processing_time_ms IS NOT NULL"
        ).fetchone()[0]
        
        return IntelligenceHealthResponse(
            session_analyses_count=analyses_count,
            project_reports_count=reports_count,
            stale_analyses_count=stale_analyses,
            stale_reports_count=stale_reports,
            avg_analysis_time_ms=avg_analysis_time,
            last_cleanup=None  # TODO: Track cleanup operations
        )
        
    except Exception as e:
        logger.error(f"Failed to get intelligence health: {e}")
        raise HTTPException(status_code=500, detail="Health check failed")


@router.post("/intelligence/cache/invalidate", response_model=CacheInvalidationResponse)
async def invalidate_cache(
    request: CacheInvalidationRequest,
    db: CleanProjectDatabase = Depends(get_database)
):
    """
    Invalidate cached analyses and reports.
    """
    try:
        start_time = datetime.now()
        analyses_invalidated = 0
        reports_invalidated = 0
        
        # Build conditions for invalidation
        conditions = []
        params = []
        
        if request.project_ids:
            placeholders = ','.join('?' for _ in request.project_ids)
            conditions.append(f"project_id IN ({placeholders})")
            params.extend(request.project_ids)
        
        if request.older_than_days:
            cutoff_date = datetime.now() - timedelta(days=request.older_than_days)
            conditions.append("generated_at < ?")
            params.append(cutoff_date)
        
        where_clause = " AND ".join(conditions) if conditions else "1=1"
        
        # Invalidate session analyses
        analyses_query = f"UPDATE session_analyses SET is_stale = TRUE WHERE {where_clause}"
        cursor = db.conn.cursor()
        cursor.execute(analyses_query, params)
        analyses_invalidated = cursor.rowcount
        
        # Invalidate project reports
        reports_conditions = conditions.copy()
        reports_params = params.copy()
        
        if request.report_types:
            report_placeholders = ','.join('?' for _ in request.report_types)
            reports_conditions.append(f"report_type IN ({report_placeholders})")
            reports_params.extend([rt.value for rt in request.report_types])
        
        reports_where = " AND ".join(reports_conditions) if reports_conditions else "1=1"
        reports_query = f"UPDATE project_reports SET is_stale = TRUE WHERE {reports_where}"
        cursor.execute(reports_query, reports_params)
        reports_invalidated = cursor.rowcount
        
        db.conn.commit()
        
        operation_time = int((datetime.now() - start_time).total_seconds() * 1000)
        
        logger.info(
            f"Cache invalidation completed: {analyses_invalidated} analyses, "
            f"{reports_invalidated} reports in {operation_time}ms"
        )
        
        return CacheInvalidationResponse(
            analyses_invalidated=analyses_invalidated,
            reports_invalidated=reports_invalidated,
            cache_entries_cleaned=analyses_invalidated + reports_invalidated,
            operation_time_ms=operation_time
        )
        
    except Exception as e:
        logger.error(f"Cache invalidation failed: {e}")
        raise HTTPException(status_code=500, detail="Cache invalidation failed")


@router.delete("/intelligence/cleanup")
async def cleanup_expired_data(
    days_old: int = Query(30, ge=1, description="Remove data older than N days"),
    dry_run: bool = Query(True, description="Preview changes without executing"),
    db: CleanProjectDatabase = Depends(get_database)
):
    """
    Clean up old intelligence data to manage storage.
    """
    try:
        cutoff_date = datetime.now() - timedelta(days=days_old)
        
        cursor = db.conn.cursor()
        
        # Count records to be removed
        old_analyses = cursor.execute(
            "SELECT COUNT(*) FROM session_analyses WHERE generated_at < ?",
            (cutoff_date,)
        ).fetchone()[0]
        
        old_reports = cursor.execute(
            "SELECT COUNT(*) FROM project_reports WHERE generated_at < ?",
            (cutoff_date,)
        ).fetchone()[0]
        
        if not dry_run:
            # Actually delete the records
            cursor.execute("DELETE FROM session_analyses WHERE generated_at < ?", (cutoff_date,))
            cursor.execute("DELETE FROM project_reports WHERE generated_at < ?", (cutoff_date,))
            db.conn.commit()
            
            logger.info(f"Cleaned up {old_analyses} analyses and {old_reports} reports older than {days_old} days")
        else:
            logger.info(f"DRY RUN: Would clean {old_analyses} analyses and {old_reports} reports")
        
        return JSONResponse(content={
            "message": f"{'Would clean' if dry_run else 'Cleaned'} {old_analyses + old_reports} records",
            "analyses_cleaned": old_analyses,
            "reports_cleaned": old_reports,
            "dry_run": dry_run,
            "cutoff_date": cutoff_date.isoformat()
        })
        
    except Exception as e:
        logger.error(f"Data cleanup failed: {e}")
        raise HTTPException(status_code=500, detail="Data cleanup failed")