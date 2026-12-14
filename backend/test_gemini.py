"""Smoke test script for GeminiClient structured JSON generation."""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from pydantic import BaseModel

_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.ai.gemini_client import GeminiClient, GeminiClientError  # noqa: E402


class StatusResponse(BaseModel):
    """Expected JSON response schema for the Gemini smoke test."""

    status: str


async def main() -> int:
    """Send a minimal JSON request to Gemini and print the validated result."""
    try:
        async with GeminiClient() as client:
            result = await client.generate_json(
                system_prompt="You return strictly valid JSON matching the requested schema.",
                user_prompt='Reply with a JSON object: {"status": "ok"}',
                schema=StatusResponse,
            )
            print(result.model_dump_json())
            return 0
    except (GeminiClientError, ValueError) as exc:
        print(f"Gemini test failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
