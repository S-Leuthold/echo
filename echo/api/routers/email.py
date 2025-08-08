from __future__ import annotations

from datetime import datetime
from typing import Any, Dict

from fastapi import APIRouter, HTTPException

from echo.api.dependencies import _get_claude_client, get_config, get_email_processor
from echo.api.utils import (
    get_cache_key,
    get_cached_data,
    set_cached_data,
    CONTEXT_BRIEFING_CACHE,
    CONTEXT_BRIEFING_CACHE_DURATION,
)
from echo.config_intelligence import ConfigDeadlineExtractor
from echo.email_intelligence import EmailCategorizer
from echo.session_intelligence import SessionNotesAnalyzer
from echo.structured_briefing import StructuredContextBriefing


router = APIRouter()


@router.post("/context-briefing")
async def get_context_briefing(request: Dict[str, Any] = {}):
    """Generate four-panel context briefing (moved into router)."""
    try:
        planning_mode = request.get("mode", "tomorrow")
        current_time = request.get("current_time", None)

        key_suffix = f"{planning_mode}-{current_time}" if current_time else planning_mode
        cache_key = get_cache_key("context_briefing", f"{datetime.now().strftime('%Y-%m-%d-%H')}-{key_suffix}")
        cached = get_cached_data(CONTEXT_BRIEFING_CACHE, cache_key, CONTEXT_BRIEFING_CACHE_DURATION)
        if cached is not None:
            return cached

        claude_client = _get_claude_client()
        if not claude_client:
            raise HTTPException(status_code=500, detail="Claude client not available")

        briefing_generator = StructuredContextBriefing(claude_client)
        email_categorizer = EmailCategorizer(claude_client)
        session_analyzer = SessionNotesAnalyzer(claude_client)
        config_extractor = ConfigDeadlineExtractor()

        config = get_config()
        email_processor = get_email_processor()
        if email_processor:
            recent_emails = email_processor.get_emails(days=1, include_conversation_data=True)
            email_context = email_categorizer.categorize_emails(recent_emails)
        else:
            email_context = {}

        # Recent session files (last 7 days)
        from pathlib import Path

        logs_dir = Path("logs")
        session_files = []
        if logs_dir.exists():
            for log_file in logs_dir.glob("*.md"):
                try:
                    file_date = datetime.fromtimestamp(log_file.stat().st_mtime)
                    if (datetime.now() - file_date).days <= 7:
                        session_files.append(str(log_file))
                except Exception:
                    continue

        session_context = session_analyzer.extract_next_items(session_files)
        config_context = config_extractor.get_upcoming_commitments(
            config=config, planning_mode=planning_mode, current_time=current_time
        )

        briefing_data = briefing_generator.build_four_panel_briefing(
            email_context=email_context, session_context=session_context, config_context=config_context
        )

        if CONTEXT_BRIEFING_CACHE_DURATION > 0:
            set_cached_data(CONTEXT_BRIEFING_CACHE, cache_key, briefing_data)

        return briefing_data
    except Exception as e:  # pragma: no cover - safety catch
        raise HTTPException(status_code=500, detail=str(e))

