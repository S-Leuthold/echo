"""
Intelligence Models

Pydantic models for AI-powered session analysis and project reporting API endpoints.
"""

import json
from datetime import datetime, date
from typing import List, Dict, Any, Optional, Union
from pydantic import BaseModel, Field, validator
from enum import Enum


# ===== ENUMS =====

class ReportType(str, Enum):
    DAILY = "daily"
    WEEKLY_STATUS = "weekly_status"
    WORKSTREAM_SUMMARY = "workstream_summary"
    PORTFOLIO = "portfolio"
    MILESTONE = "milestone"


class AnalysisStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    STALE = "stale"


# ===== SESSION ANALYSIS MODELS =====

class SessionAnalysisRequest(BaseModel):
    """Request to analyze a session."""
    session_id: str = Field(..., description="ID of the session to analyze")
    force_regenerate: bool = Field(False, description="Force regeneration even if analysis exists")
    analysis_depth: str = Field("standard", description="Analysis depth: quick, standard, comprehensive")
    include_technical: bool = Field(True, description="Include technical decision analysis")
    model_override: Optional[str] = Field(None, description="Override default model (e.g., claude-opus-4)")
    
    @validator('analysis_depth')
    def validate_depth(cls, v):
        if v not in ["quick", "standard", "comprehensive"]:
            raise ValueError("analysis_depth must be: quick, standard, or comprehensive")
        return v


class SessionInsight(BaseModel):
    """Individual insight from session analysis."""
    type: str = Field(..., description="Insight type: technical, process, learning, etc.")
    insight: str = Field(..., description="The actual insight text")
    confidence: float = Field(..., ge=0, le=1, description="Confidence score 0-1")
    tags: List[str] = Field(default_factory=list, description="Associated tags")


class SessionAnalysisResponse(BaseModel):
    """Response containing session analysis results."""
    id: str
    session_id: str
    project_id: str
    parent_project_id: Optional[str]
    
    # Analysis content
    summary: str
    detailed_analysis: Optional[str]
    key_insights: List[SessionInsight]
    extracted_keywords: List[str]
    
    # Scoring metrics
    sentiment_score: Optional[float] = Field(None, ge=-1, le=1)
    productivity_score: Optional[float] = Field(None, ge=0, le=1)
    focus_score: Optional[float] = Field(None, ge=0, le=1)
    
    # Technical analysis
    technical_decisions: List[Dict[str, Any]] = Field(default_factory=list)
    code_patterns_identified: List[str] = Field(default_factory=list)
    bugs_resolved: List[Dict[str, str]] = Field(default_factory=list)
    features_implemented: List[Dict[str, str]] = Field(default_factory=list)
    
    # Metadata
    model_version: str
    confidence_score: float = Field(..., ge=0, le=1)
    analysis_date: date
    is_stale: bool
    generated_at: datetime
    
    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat(),
            date: lambda v: v.isoformat()
        }


class BulkAnalysisRequest(BaseModel):
    """Request to analyze multiple sessions."""
    session_ids: List[str] = Field(..., min_items=1, max_items=50)
    force_regenerate: bool = Field(False)
    analysis_depth: str = Field("standard")
    parallel_processing: bool = Field(True, description="Process sessions in parallel")
    
    @validator('session_ids')
    def validate_session_ids(cls, v):
        if len(set(v)) != len(v):
            raise ValueError("session_ids must be unique")
        return v


class BulkAnalysisResponse(BaseModel):
    """Response from bulk session analysis."""
    job_id: str
    total_sessions: int
    status: AnalysisStatus
    completed_analyses: List[SessionAnalysisResponse] = Field(default_factory=list)
    failed_sessions: List[Dict[str, str]] = Field(default_factory=list)
    processing_time_ms: Optional[int] = None


# ===== PROJECT REPORT MODELS =====

class ReportGenerationRequest(BaseModel):
    """Request to generate a project report."""
    project_id: str = Field(..., description="ID of the project or workstream")
    report_type: ReportType = Field(..., description="Type of report to generate")
    period_start: date = Field(..., description="Report period start date")
    period_end: date = Field(..., description="Report period end date")
    force_regenerate: bool = Field(False, description="Force regeneration even if report exists")
    include_draft: bool = Field(False, description="Generate as draft for review")
    custom_context: Optional[Dict[str, Any]] = Field(None, description="Additional context for generation")
    
    @validator('period_end')
    def validate_period_end(cls, v, values):
        if 'period_start' in values and v <= values['period_start']:
            raise ValueError('period_end must be after period_start')
        return v


class ReportMetrics(BaseModel):
    """Metrics snapshot for a report."""
    total_sessions: int = Field(0, ge=0)
    total_hours: float = Field(0.0, ge=0)
    productivity_avg: Optional[float] = Field(None, ge=0, le=1)
    focus_avg: Optional[float] = Field(None, ge=0, le=1)
    completion_rate: Optional[float] = Field(None, ge=0, le=1)
    active_days: int = Field(0, ge=0)


class ProjectReportResponse(BaseModel):
    """Response containing project report."""
    id: str
    project_id: str
    parent_project_id: Optional[str]
    report_type: ReportType
    
    # Report period
    period_start: date
    period_end: date
    period_label: str
    
    # Report content
    executive_summary: str
    detailed_report: str
    metrics_snapshot: ReportMetrics
    accomplishments: List[Dict[str, Any]] = Field(default_factory=list)
    blockers: List[Dict[str, Any]] = Field(default_factory=list)
    decisions_required: List[Dict[str, Any]] = Field(default_factory=list)
    next_period_priorities: List[str] = Field(default_factory=list)
    
    # Hierarchical data
    workstream_contributions: Optional[Dict[str, Any]] = None
    rollup_metrics: Optional[Dict[str, Any]] = None
    
    # Generation metadata
    model_version: str
    confidence_score: float = Field(..., ge=0, le=1)
    data_completeness: float = Field(..., ge=0, le=1)
    source_session_count: int = Field(0, ge=0)
    source_data_hours: float = Field(0.0, ge=0)
    
    # Status
    is_draft: bool = False
    is_stale: bool = False
    view_count: int = Field(0, ge=0)
    user_feedback_score: Optional[int] = Field(None, ge=1, le=5)
    
    # Timestamps
    generated_at: datetime
    published_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat(),
            date: lambda v: v.isoformat()
        }


class WeeklyReportRequest(BaseModel):
    """Convenience request for weekly reports."""
    project_id: str
    week_start: Optional[date] = Field(None, description="Auto-calculated if not provided")
    include_workstreams: bool = Field(True, description="Include workstream breakdown")
    force_regenerate: bool = Field(False)
    
    @validator('week_start')
    def validate_week_start(cls, v):
        if v and v.weekday() != 0:  # Monday is 0
            raise ValueError('week_start must be a Monday')
        return v


class PortfolioReportRequest(BaseModel):
    """Request for portfolio-level report."""
    parent_project_ids: Optional[List[str]] = Field(None, description="Specific projects, or all if None")
    period_start: date
    period_end: date
    include_inactive: bool = Field(False, description="Include inactive projects")
    focus_areas: Optional[List[str]] = Field(None, description="Specific focus areas to highlight")


# ===== STATUS AND RESPONSE MODELS =====

class ReportGenerationStatus(BaseModel):
    """Status of report generation job."""
    job_id: str
    project_id: str
    report_type: ReportType
    status: AnalysisStatus
    progress_percentage: int = Field(0, ge=0, le=100)
    estimated_completion: Optional[datetime] = None
    error_message: Optional[str] = None
    created_at: datetime


class IntelligenceHealthResponse(BaseModel):
    """Health check for intelligence systems."""
    session_analyses_count: int
    project_reports_count: int
    stale_analyses_count: int
    stale_reports_count: int
    cache_hit_rate: Optional[float] = Field(None, ge=0, le=1)
    avg_analysis_time_ms: Optional[float] = None
    avg_report_time_ms: Optional[float] = None
    last_cleanup: Optional[datetime] = None


class IntelligenceStatsResponse(BaseModel):
    """Statistics about intelligence generation."""
    total_sessions_analyzed: int
    total_reports_generated: int
    models_used: Dict[str, int]  # model_name -> count
    avg_confidence_score: float = Field(0, ge=0, le=1)
    top_insights_categories: List[Dict[str, Any]] = Field(default_factory=list)
    productivity_trends: Optional[Dict[str, Any]] = None


# ===== BATCH OPERATIONS =====

class BatchReportRequest(BaseModel):
    """Request to generate multiple reports."""
    requests: List[ReportGenerationRequest] = Field(..., min_items=1, max_items=20)
    parallel_processing: bool = Field(True)
    stop_on_first_error: bool = Field(False)


class BatchReportResponse(BaseModel):
    """Response from batch report generation."""
    job_id: str
    total_requests: int
    completed_reports: List[ProjectReportResponse] = Field(default_factory=list)
    failed_requests: List[Dict[str, Any]] = Field(default_factory=list)
    status: AnalysisStatus
    total_processing_time_ms: Optional[int] = None


# ===== CACHE MANAGEMENT =====

class CacheInvalidationRequest(BaseModel):
    """Request to invalidate cache entries."""
    project_ids: Optional[List[str]] = Field(None, description="Specific projects, or all if None")
    report_types: Optional[List[ReportType]] = Field(None, description="Specific report types")
    older_than_days: Optional[int] = Field(None, ge=1, description="Invalidate entries older than X days")
    reason: str = Field("manual_invalidation", description="Reason for invalidation")


class CacheInvalidationResponse(BaseModel):
    """Response from cache invalidation."""
    analyses_invalidated: int
    reports_invalidated: int
    cache_entries_cleaned: int
    operation_time_ms: int


# ===== ERROR MODELS =====

class IntelligenceError(BaseModel):
    """Error response from intelligence operations."""
    error_type: str = Field(..., description="Error category")
    message: str = Field(..., description="Human-readable error message")
    details: Optional[Dict[str, Any]] = Field(None, description="Additional error details")
    retry_after: Optional[int] = Field(None, description="Seconds to wait before retry")
    request_id: Optional[str] = Field(None, description="Request ID for tracking")