from __future__ import annotations

import json
import os
import time as time_module
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException

from echo.api.models.request_models import PlanningRequest
from echo.api.dependencies import get_config
from echo.llm.factory import get_llm_client, default_planning_model
from echo.prompts.unified_planning import build_unified_planning_prompt
from echo.utils.json_parse import parse_json_response


router = APIRouter()


@router.post("/plan-v2")
async def create_plan_v2(request: PlanningRequest):
    """Claude/OpenAI-agnostic plan generation with shared JSON parsing."""
    try:
        config = get_config()
        if not config:
            raise HTTPException(status_code=500, detail="Configuration not loaded")

        # Build calendar events from request + config anchors/fixed
        calendar_events: List[Dict[str, Any]] = []
        try:
            weekday = datetime.now().strftime("%A").lower()
            today_schedule = config.weekly_schedule.get(weekday, {}) if hasattr(config, "weekly_schedule") else {}
            anchors = today_schedule.get("anchors", [])
            fixed = today_schedule.get("fixed", [])

            # From request
            if getattr(request, "fixed_events", None):
                events_list = request.fixed_events if isinstance(request.fixed_events, list) else [request.fixed_events]
                for event in events_list:
                    if isinstance(event, str):
                        calendar_events.append({"event": event, "type": "fixed"})
                    elif isinstance(event, dict):
                        calendar_events.append(
                            {
                                "time": event.get("time", ""),
                                "event": event.get("event", event.get("task", str(event))),
                                "type": "fixed",
                            }
                        )

            # From config
            for anchor in anchors or []:
                if isinstance(anchor, dict):
                    calendar_events.append(
                        {"time": anchor.get("time", ""), "event": anchor.get("task", anchor.get("event", "")), "type": "anchor"}
                    )
                elif isinstance(anchor, str):
                    calendar_events.append({"event": anchor, "type": "anchor"})

            for fixed_event in fixed or []:
                if isinstance(fixed_event, dict):
                    calendar_events.append(
                        {
                            "time": fixed_event.get("time", ""),
                            "event": fixed_event.get("task", fixed_event.get("event", "")),
                            "type": "fixed",
                        }
                    )
                elif isinstance(fixed_event, str):
                    calendar_events.append({"event": fixed_event, "type": "fixed"})
        except Exception:
            calendar_events = []

        planning_mode = getattr(request, "planning_mode", "tomorrow")
        current_time = getattr(request, "current_time", None)
        schedulable_start_time = current_time if planning_mode == "today" and current_time else None

        prompt = build_unified_planning_prompt(
            most_important=getattr(request, "most_important", ""),
            todos=getattr(request, "todos", []),
            energy_level=str(getattr(request, "energy_level", "5")),
            non_negotiables=getattr(request, "non_negotiables", ""),
            avoid_today=getattr(request, "avoid_today", ""),
            email_context={},
            calendar_events=calendar_events,
            session_insights=[],
            reminders=[],
            config=config,
            routine_overrides=getattr(request, "routine_overrides", "") or "",
            planning_mode=planning_mode,
            schedulable_start_time=schedulable_start_time,
        )

        # LLM call
        llm = get_llm_client()
        response_text = llm.call_text(default_planning_model(), prompt, max_tokens=4000, temperature=0.3)
        if not response_text:
            raise HTTPException(status_code=500, detail="Empty response from LLM")

        # Parse JSON using shared util; normalize schedule->blocks
        parsed = parse_json_response(response_text)
        if "schedule" in parsed and "blocks" not in parsed:
            parsed["blocks"] = parsed["schedule"]

        # Save plan
        now = datetime.now()
        target_date = now + (timedelta(days=1) if planning_mode == "tomorrow" else timedelta(days=0))
        target_str = target_date.strftime("%Y-%m-%d")
        plans_base_dir = os.getenv("ECHO_PLANS_DIR", "plans")
        plans_dir = Path(plans_base_dir).resolve()
        plans_dir.mkdir(parents=True, exist_ok=True)

        plan_file = plans_dir / f"{target_str}-enhanced-plan.json"
        if plan_file.exists():
            backup = plans_dir / f"{target_str}-enhanced-plan-backup-{int(time_module.time())}.json"
            plan_file.rename(backup)

        parsed.setdefault("metadata", {})
        parsed["metadata"].update(
            {
                "generated_at": datetime.now().isoformat(),
                "target_date": target_str,
                "planning_mode": planning_mode,
                "model": default_planning_model(),
                "prompt_version": "unified_v2",
                "request_id": f"plan_{int(time_module.time())}",
            }
        )

        with open(plan_file, "w") as f:
            json.dump(parsed, f, indent=2)

        return parsed
    except HTTPException:
        raise
    except Exception as e:  # pragma: no cover - safety catch
        raise HTTPException(status_code=500, detail=str(e))

