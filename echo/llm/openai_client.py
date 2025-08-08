from __future__ import annotations

import os
from typing import Optional

from .base import LLMClient


class OpenAILLM(LLMClient):
    def __init__(self, api_key: Optional[str] = None):
        try:
            import openai  # type: ignore
        except Exception as e:  # pragma: no cover - import guard
            raise RuntimeError("openai package is required for OpenAILLM") from e

        # OpenAI v1 client style
        self._openai = openai
        self._client = openai.OpenAI(api_key=api_key or os.getenv("OPENAI_API_KEY"))

    def call_text(self, model: str, prompt: str, max_tokens: int = 4000, temperature: float = 0.2) -> str:
        resp = self._client.chat.completions.create(
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
            messages=[
                {"role": "system", "content": "You are a helpful assistant that follows instructions precisely."},
                {"role": "user", "content": prompt},
            ],
        )
        return resp.choices[0].message.content or ""

