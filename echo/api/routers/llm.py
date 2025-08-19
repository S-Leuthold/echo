"""
LLM Jobs Router

Generic LLM service for AI enhancement tasks with streaming support.
Provides versioned prompt system and Server-Sent Events for real-time updates.
"""

import json
import logging
import asyncio
from datetime import datetime
from typing import Any, Dict, List, Optional, AsyncGenerator
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, validator

from echo.llm.factory import get_llm_client, default_planning_model, default_enhancement_model
from echo.utils.json_parse import parse_json_response

router = APIRouter(prefix="/v2/llm", tags=["LLM Jobs"])
logger = logging.getLogger(__name__)


# ===== REQUEST MODELS =====

class LLMJobRequest(BaseModel):
    job_type: str = Field(..., description="Type of LLM job to execute")
    job_version: str = Field("1.0.0", description="Version of job prompt to use")
    payload: Dict[str, Any] = Field(..., description="Job-specific payload data")
    style: Optional[str] = Field("crisp", description="Output style: crisp, casual, or formal")
    enhance_fields: Optional[List[str]] = Field(None, description="Specific fields to enhance")
    preserve_user_edits: Optional[Dict[str, Any]] = Field(None, description="User edits to preserve")
    idempotency_key: str = Field(..., description="Unique key for request deduplication")

    @validator('job_type')
    def validate_job_type(cls, v):
        allowed_types = ["project_summary", "workstream_enhance"]
        if v not in allowed_types:
            raise ValueError(f"job_type must be one of {allowed_types}")
        return v

    @validator('style')
    def validate_style(cls, v):
        if v and v not in ["crisp", "casual", "formal", "casual-crisp"]:
            raise ValueError("style must be one of: crisp, casual, formal, casual-crisp")
        return v


class ProjectSummaryPayload(BaseModel):
    project_name: str = Field(..., min_length=1, max_length=200)
    central_focus: str = Field(..., min_length=1, max_length=500)
    why_this_matters: Optional[str] = Field(None, max_length=1000)
    workstreams: List[Dict[str, Any]] = Field(default_factory=list)
    max_summary_words: int = Field(120, ge=50, le=300)


# ===== RESPONSE MODELS =====

class FieldSource(BaseModel):
    content: str = Field(..., description="Field content")
    source: str = Field(..., description="Content source: ai, user, or merged")
    ai_version: Optional[str] = Field(None, description="AI prompt version if AI-generated")
    user_modified_at: Optional[datetime] = Field(None, description="Last user modification time")


class AIJobMetadata(BaseModel):
    job_type: str
    job_version: str
    prompt_version: str
    model: str
    processing_time_ms: int
    tokens_used: Optional[int] = None
    cache_hit: bool = False
    fallback_used: bool = False
    request_id: str
    timestamp: datetime


class LLMJobResponse(BaseModel):
    enhanced_fields: Dict[str, FieldSource]
    meta: AIJobMetadata


class StreamingUpdate(BaseModel):
    phase: str = Field(..., description="Current phase: thinking, drafting, complete, error")
    progress: int = Field(0, ge=0, le=100, description="Progress percentage")
    partial_content: Optional[Dict[str, str]] = Field(None, description="Partial field updates")
    full_content: Optional[Dict[str, FieldSource]] = Field(None, description="Complete results")
    error: Optional[str] = Field(None, description="Error message if phase is error")


# ===== JOB PROCESSORS =====

async def process_project_summary_job(
    payload: ProjectSummaryPayload, 
    style: str,
    job_version: str,
    request_id: str
) -> Dict[str, FieldSource]:
    """Process project summary enhancement job."""
    try:
        # Import here to avoid circular imports
        from echo.prompts.project_summary import build_project_summary_prompt
        
        logger.info(f"Processing project summary job {request_id}")
        
        # Build prompt based on payload and style
        prompt = build_project_summary_prompt(
            project_name=payload.project_name,
            central_focus=payload.central_focus,
            why_this_matters=payload.why_this_matters or "",
            workstreams=payload.workstreams,
            style=style,
            max_summary_words=payload.max_summary_words
        )
        
        # Call LLM
        llm = get_llm_client()
        model = default_enhancement_model()
        
        response_text = llm.call_text(
            model=model,
            prompt=prompt,
            max_tokens=2000,
            temperature=0.3
        )
        
        if not response_text:
            raise ValueError("Empty response from LLM")
        
        # Parse structured response
        parsed_response = parse_json_response(response_text)
        
        # Convert to FieldSource format
        enhanced_fields = {}
        
        # Enhanced summary
        if "summary" in parsed_response:
            enhanced_fields["summary"] = FieldSource(
                content=parsed_response["summary"],
                source="ai",
                ai_version=job_version
            )
        
        # Enhanced workstreams
        if "workstreams" in parsed_response and isinstance(parsed_response["workstreams"], list):
            for i, workstream in enumerate(parsed_response["workstreams"]):
                if isinstance(workstream, dict) and "purpose_rewrite" in workstream:
                    enhanced_fields[f"workstream_{i}_purpose"] = FieldSource(
                        content=workstream["purpose_rewrite"],
                        source="ai",
                        ai_version=job_version
                    )
        
        logger.info(f"Successfully processed project summary job {request_id}")
        return enhanced_fields
        
    except Exception as e:
        logger.error(f"Error processing project summary job {request_id}: {e}")
        raise


# ===== FALLBACK HANDLERS =====

def get_domain_aware_fallback(project_name: str, central_focus: str) -> Dict[str, FieldSource]:
    """Generate domain-aware fallback content when AI fails."""
    
    # Simple domain detection based on keywords
    focus_lower = central_focus.lower()
    
    if any(word in focus_lower for word in ["research", "study", "investigate", "analyze"]):
        template = f"{project_name} involves systematic investigation into {central_focus.lower()}. This research will provide valuable insights and contribute to our understanding of the subject area."
    elif any(word in focus_lower for word in ["develop", "build", "create", "implement"]):
        template = f"{project_name} focuses on developing solutions related to {central_focus.lower()}. This development work will deliver practical outcomes and enhance our capabilities."
    elif any(word in focus_lower for word in ["admin", "manage", "organize", "coordinate"]):
        template = f"{project_name} handles operational work to {central_focus.lower()}. This administrative effort ensures smooth operations and effective coordination."
    else:
        template = f"{project_name} addresses {central_focus.lower()}. This project will advance our objectives through focused effort and strategic implementation."
    
    return {
        "summary": FieldSource(
            content=template,
            source="ai",  # Still marked as AI but from fallback
            ai_version="fallback_1.0.0"
        )
    }


# ===== STREAMING GENERATORS =====

async def stream_llm_job(job_request: LLMJobRequest) -> AsyncGenerator[str, None]:
    """Generate streaming updates for LLM job processing."""
    request_id = str(uuid4())
    start_time = datetime.now()
    
    try:
        # Initial thinking phase
        yield f"data: {json.dumps(StreamingUpdate(phase='thinking', progress=10).dict())}\n\n"
        
        # Small delay to show thinking state
        await asyncio.sleep(0.2)
        
        # Processing phase
        yield f"data: {json.dumps(StreamingUpdate(phase='drafting', progress=30).dict())}\n\n"
        
        # Process the actual job
        enhanced_fields = None
        fallback_used = False
        
        try:
            if job_request.job_type == "project_summary":
                payload = ProjectSummaryPayload(**job_request.payload)
                enhanced_fields = await process_project_summary_job(
                    payload=payload,
                    style=job_request.style or "crisp",
                    job_version=job_request.job_version,
                    request_id=request_id
                )
            else:
                raise ValueError(f"Unknown job type: {job_request.job_type}")
                
        except Exception as e:
            logger.warning(f"LLM processing failed for {request_id}: {e}, using fallback")
            
            # Try fallback
            if job_request.job_type == "project_summary":
                payload = ProjectSummaryPayload(**job_request.payload)
                enhanced_fields = get_domain_aware_fallback(
                    payload.project_name,
                    payload.central_focus
                )
                fallback_used = True
            else:
                raise  # Re-raise if we don't have a fallback
        
        # Progress update
        yield f"data: {json.dumps(StreamingUpdate(phase='drafting', progress=80).dict())}\n\n"
        
        # Build metadata
        processing_time = int((datetime.now() - start_time).total_seconds() * 1000)
        meta = AIJobMetadata(
            job_type=job_request.job_type,
            job_version=job_request.job_version,
            prompt_version=f"{job_request.job_type}_v{job_request.job_version}",
            model=default_enhancement_model(),
            processing_time_ms=processing_time,
            cache_hit=False,
            fallback_used=fallback_used,
            request_id=request_id,
            timestamp=datetime.now()
        )
        
        # Final completion
        final_update = StreamingUpdate(
            phase="complete",
            progress=100,
            full_content=enhanced_fields
        )
        
        yield f"data: {json.dumps(final_update.dict())}\n\n"
        
        logger.info(f"Successfully streamed job {request_id} in {processing_time}ms")
        
    except Exception as e:
        logger.error(f"Streaming job {request_id} failed: {e}")
        
        error_update = StreamingUpdate(
            phase="error",
            progress=0,
            error=str(e)
        )
        
        yield f"data: {json.dumps(error_update.dict())}\n\n"


# ===== ENDPOINTS =====

@router.get("/jobs/stream")
async def stream_llm_job_endpoint(
    job_type: str,
    job_version: str,
    payload: str,  # JSON string
    style: str,
    idempotency_key: str
):
    """Stream LLM job processing via Server-Sent Events."""
    try:
        # Parse the JSON payload
        import json
        payload_dict = json.loads(payload)
        
        # Create the job request object
        job_request = LLMJobRequest(
            job_type=job_type,
            job_version=job_version,
            payload=payload_dict,
            style=style,
            idempotency_key=idempotency_key
        )
        
        logger.info(f"Starting streaming job: {job_request.job_type} with key {job_request.idempotency_key}")
        
        return StreamingResponse(
            stream_llm_job(job_request),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type",
            }
        )
        
    except Exception as e:
        logger.error(f"Failed to start streaming job: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/jobs", response_model=LLMJobResponse)
async def process_llm_job(job_request: LLMJobRequest):
    """Process LLM job synchronously (non-streaming fallback)."""
    try:
        request_id = str(uuid4())
        start_time = datetime.now()
        
        logger.info(f"Processing synchronous job: {job_request.job_type} with key {job_request.idempotency_key}")
        
        # Process job
        enhanced_fields = None
        fallback_used = False
        
        if job_request.job_type == "project_summary":
            try:
                payload = ProjectSummaryPayload(**job_request.payload)
                enhanced_fields = await process_project_summary_job(
                    payload=payload,
                    style=job_request.style or "crisp",
                    job_version=job_request.job_version,
                    request_id=request_id
                )
            except Exception as e:
                logger.warning(f"LLM processing failed: {e}, using fallback")
                payload = ProjectSummaryPayload(**job_request.payload)
                enhanced_fields = get_domain_aware_fallback(
                    payload.project_name,
                    payload.central_focus
                )
                fallback_used = True
        else:
            raise HTTPException(status_code=400, detail=f"Unknown job type: {job_request.job_type}")
        
        # Build response
        processing_time = int((datetime.now() - start_time).total_seconds() * 1000)
        meta = AIJobMetadata(
            job_type=job_request.job_type,
            job_version=job_request.job_version,
            prompt_version=f"{job_request.job_type}_v{job_request.job_version}",
            model=default_enhancement_model(),
            processing_time_ms=processing_time,
            cache_hit=False,
            fallback_used=fallback_used,
            request_id=request_id,
            timestamp=datetime.now()
        )
        
        return LLMJobResponse(
            enhanced_fields=enhanced_fields,
            meta=meta
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"LLM job processing failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/jobs/health")
async def llm_health_check():
    """Health check for LLM service."""
    try:
        # Test LLM client availability
        llm = get_llm_client()
        model = default_enhancement_model()
        
        # Simple test call
        response = llm.call_text(
            model=model,
            prompt="Test prompt. Respond with 'OK'.",
            max_tokens=10,
            temperature=0
        )
        
        return {
            "status": "healthy",
            "model": model,
            "test_response_length": len(response) if response else 0,
            "timestamp": datetime.now().isoformat()
        }
        
    except Exception as e:
        logger.error(f"LLM health check failed: {e}")
        raise HTTPException(status_code=503, detail=f"LLM service unavailable: {str(e)}")