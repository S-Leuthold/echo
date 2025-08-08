from __future__ import annotations

from typing import Protocol


class LLMClient(Protocol):
    """Minimal interface for text-only LLM calls.

    Implementations should return the assistant text for a given prompt.
    """

    def call_text(
        self,
        model: str,
        prompt: str,
        max_tokens: int = 4000,
        temperature: float = 0.2,
    ) -> str:  # pragma: no cover - thin wrapper
        ...

