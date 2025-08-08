from __future__ import annotations

import json
from typing import Any, Dict


def parse_json_response(text: str) -> Dict[str, Any]:
    """Parse JSON that may be wrapped in code fences or include text.

    - Strips ```json``` fences
    - Attempts brace-matching extraction when needed
    - Raises ValueError with helpful message on failure
    """
    if text is None:
        raise ValueError("No text to parse (got None)")

    s = text.strip()

    # If the entire string is JSON
    try:
        obj = json.loads(s)
        if isinstance(obj, dict):
            return obj
    except json.JSONDecodeError:
        pass

    # Remove markdown code fences if present
    if s.startswith("```json"):
        s = s[7:]
    if s.endswith("```"):
        s = s[:-3]
    s = s.strip()

    # Try direct parse again
    try:
        obj = json.loads(s)
        if isinstance(obj, dict):
            return obj
    except json.JSONDecodeError:
        pass

    # Fallback: brace matching extraction
    start = s.find("{")
    end = s.rfind("}")
    if start != -1 and end != -1 and end > start:
        candidate = s[start : end + 1]
        try:
            obj = json.loads(candidate)
            if isinstance(obj, dict):
                return obj
        except json.JSONDecodeError:
            pass

    raise ValueError("Failed to parse JSON from response")

