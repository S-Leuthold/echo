from __future__ import annotations

import os
from typing import Optional

from .base import LLMClient


class AnthropicLLM(LLMClient):
    def __init__(self, api_key: Optional[str] = None):
        try:
            import anthropic  # type: ignore
        except Exception as e:  # pragma: no cover - import guard
            raise RuntimeError("anthropic package is required for AnthropicLLM") from e

        self._anthropic = anthropic
        self._client = anthropic.Anthropic(api_key=api_key or os.getenv("ANTHROPIC_API_KEY"))

    def call_text(self, model: str, prompt: str, max_tokens: int = 4000, temperature: float = 0.2) -> str:
        msg = self._client.messages.create(
            model=model,
            max_tokens=max_tokens,
            temperature=temperature,
            messages=[{"role": "user", "content": prompt}],
        )
        if not msg.content:
            return ""
        return msg.content[0].text or ""

