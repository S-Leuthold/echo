from __future__ import annotations

import os
from typing import Optional

from .base import LLMClient


def get_llm_client(provider: Optional[str] = None) -> LLMClient:
    """Return an `LLMClient` based on env or argument.

    - ECHO_LLM_PROVIDER: 'anthropic' (default) or 'openai'
    - ECHO_LLM_MODEL: optional default model hint for callers
    """
    provider = (provider or os.getenv("ECHO_LLM_PROVIDER") or "anthropic").lower()
    if provider == "openai":
        from .openai_client import OpenAILLM

        return OpenAILLM()
    # default anthropic
    from .anthropic_client import AnthropicLLM

    return AnthropicLLM()


def default_planning_model() -> str:
    """Return a reasonable default planning model based on the provider."""
    provider = (os.getenv("ECHO_LLM_PROVIDER") or "anthropic").lower()
    model = os.getenv("ECHO_PLANNING_MODEL")
    if model:
        return model
    if provider == "openai":
        return "gpt-4o"
    return "claude-opus-4-20250514"


def default_enhancement_model() -> str:
    """Return a fast, cost-effective model for content enhancement tasks."""
    provider = (os.getenv("ECHO_LLM_PROVIDER") or "anthropic").lower()
    model = os.getenv("ECHO_ENHANCEMENT_MODEL")
    if model:
        return model
    if provider == "openai":
        return "gpt-4o-mini"
    return "claude-3-5-haiku-latest"

