"""Async Gemini client built on the official google-genai SDK."""

from __future__ import annotations

import asyncio
import json
import logging
import random
import re
from typing import TypeVar

from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from ..config import get_gemini_api_key

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)

DEFAULT_MODEL = "gemini-2.5-flash"
_RETRYABLE_STATUS_CODES = frozenset({408, 429, 500, 502, 503, 504, 529})
_CODE_FENCE_RE = re.compile(r"^\s*```(?:json)?\s*\n?(.*?)\n?\s*```\s*$", re.DOTALL)


def _collect_transient_network_errors() -> tuple[type[BaseException], ...]:
    """Build the tuple of transient transport exceptions available in this environment."""
    error_types: list[type[BaseException]] = [TimeoutError, ConnectionError]
    for module_name in ("httpx2", "httpx"):
        try:
            module = __import__(module_name)
        except ImportError:
            continue
        http_error = getattr(module, "HTTPError", None)
        if isinstance(http_error, type) and issubclass(http_error, BaseException):
            error_types.append(http_error)
    return tuple(error_types)


_TRANSIENT_NETWORK_ERRORS = _collect_transient_network_errors()


class GeminiClientError(Exception):
    """Base exception for errors raised by GeminiClient."""


class GeminiAPIError(GeminiClientError):
    """Raised when the Gemini API returns an error or a request fails."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int | None = None,
        status: str | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.status = status


class GeminiRateLimitError(GeminiAPIError):
    """Raised when Gemini API rate limits persist after retries."""


class GeminiInvalidJSONError(GeminiClientError, ValueError):
    """Raised when the model output is not valid JSON matching the schema."""


def _strip_code_fences(text: str) -> str:
    """Remove surrounding markdown code fences if the model included them."""
    stripped = text.strip()
    match = _CODE_FENCE_RE.match(stripped)
    return match.group(1).strip() if match else stripped


def _extract_retry_after_seconds(exc: errors.APIError) -> float | None:
    """Extract numeric Retry-After header seconds from an APIError response if available."""
    response = getattr(exc, "response", None)
    headers = getattr(response, "headers", None)
    if not headers:
        return None
    raw_value = headers.get("retry-after") or headers.get("Retry-After")
    if raw_value is None:
        return None
    try:
        seconds = float(raw_value)
    except (TypeError, ValueError):
        return None
    return max(0.0, seconds)


def _is_rate_limit_error(code: int | None, status: str | None) -> bool:
    return code == 429 or (status is not None and status.upper() == "RESOURCE_EXHAUSTED")


def _is_not_found_error(code: int | None, status: str | None) -> bool:
    return code == 404 or (status is not None and status.upper() == "NOT_FOUND")


def _describe_empty_response(response: types.GenerateContentResponse) -> str:
    """Build a concise diagnostic description when a response contains no text."""
    details: list[str] = []
    prompt_feedback = getattr(response, "prompt_feedback", None)
    block_reason = getattr(prompt_feedback, "block_reason", None)
    if block_reason:
        details.append(f"block_reason={block_reason}")
    candidates = getattr(response, "candidates", None) or []
    if candidates:
        finish_reason = getattr(candidates[0], "finish_reason", None)
        if finish_reason:
            details.append(f"finish_reason={finish_reason}")
    return ", ".join(details) if details else "no text content returned"


class GeminiClient:
    """Async client wrapper around google-genai for schema-validated JSON output."""

    def __init__(
        self,
        api_key: str | None = None,
        model: str = DEFAULT_MODEL,
        max_json_retries: int = 2,
        max_api_retries: int = 3,
        retry_base_delay: float = 1.0,
        retry_max_delay: float = 30.0,
        temperature: float | None = None,
        client: genai.Client | None = None,
    ) -> None:
        """Initialize the async Gemini client.

        Args:
            api_key: Optional explicit API key; defaults to GEMINI_API_KEY from config.
            model: Gemini model ID to use.
            max_json_retries: Number of retries when JSON parsing or schema validation fails.
            max_api_retries: Number of retries for rate limits and transient API/network errors.
            retry_base_delay: Base delay in seconds for exponential backoff.
            retry_max_delay: Maximum delay in seconds between retries.
            temperature: Optional sampling temperature override.
            client: Optional pre-configured google.genai.Client (primarily for testing).
        """
        if max_json_retries < 0:
            raise ValueError("max_json_retries must be >= 0")
        if max_api_retries < 0:
            raise ValueError("max_api_retries must be >= 0")
        if retry_base_delay < 0 or retry_max_delay < 0:
            raise ValueError("retry delays must be >= 0")

        self.model = model
        self.max_json_retries = max_json_retries
        self.max_api_retries = max_api_retries
        self.retry_base_delay = retry_base_delay
        self.retry_max_delay = retry_max_delay
        self.temperature = temperature

        if client is not None:
            self._client = client
            self._owns_client = False
        else:
            if api_key is not None:
                resolved_key = api_key.strip()
                if not resolved_key:
                    raise ValueError("api_key must be a non-empty string.")
            else:
                resolved_key = get_gemini_api_key()

            # Disable the SDK's internal retry loop so GeminiClient owns backoff and errors.
            self._client = genai.Client(
                api_key=resolved_key,
                http_options=types.HttpOptions(
                    retry_options=types.HttpRetryOptions(attempts=1)
                ),
            )
            self._owns_client = True

    def __repr__(self) -> str:
        return f"GeminiClient(model={self.model!r})"

    async def aclose(self) -> None:
        """Close underlying HTTP client resources if owned by this instance."""
        if self._owns_client:
            await self._client.aio.aclose()
            self._client.close()

    async def __aenter__(self) -> GeminiClient:
        return self

    async def __aexit__(self, *args: object) -> None:
        await self.aclose()

    def _compute_backoff_delay(
        self, attempt: int, retry_after: float | None = None
    ) -> float:
        if retry_after is not None:
            return min(self.retry_max_delay, retry_after)
        if self.retry_base_delay == 0:
            return 0.0
        base = self.retry_base_delay * (2**attempt)
        jitter = random.uniform(0.0, min(1.0, self.retry_base_delay))
        return min(self.retry_max_delay, base + jitter)

    async def _call_model_with_api_retries(
        self,
        user_prompt: str,
        config: types.GenerateContentConfig,
    ) -> types.GenerateContentResponse:
        """Execute generate_content with exponential backoff on rate limits and transient errors."""
        total_attempts = self.max_api_retries + 1
        for attempt in range(total_attempts):
            try:
                return await self._client.aio.models.generate_content(
                    model=self.model,
                    contents=user_prompt,
                    config=config,
                )
            except errors.APIError as exc:
                code = getattr(exc, "code", None)
                status = getattr(exc, "status", None)
                detail = getattr(exc, "message", None) or str(exc)
                rate_limited = _is_rate_limit_error(code, status)
                retryable = rate_limited or (code in _RETRYABLE_STATUS_CODES)

                if retryable and attempt < self.max_api_retries:
                    delay = self._compute_backoff_delay(
                        attempt, _extract_retry_after_seconds(exc)
                    )
                    logger.warning(
                        "Gemini API transient error (code=%s, status=%s) on attempt %d/%d; "
                        "retrying in %.2fs.",
                        code,
                        status,
                        attempt + 1,
                        total_attempts,
                        delay,
                    )
                    if delay > 0:
                        await asyncio.sleep(delay)
                    continue

                if rate_limited:
                    raise GeminiRateLimitError(
                        f"Gemini API rate limit exceeded (code={code}, status={status}): {detail}",
                        status_code=code,
                        status=status,
                    ) from exc

                if code in (401, 403):
                    raise GeminiAPIError(
                        f"Gemini API authentication or permission error (code={code}): {detail}",
                        status_code=code,
                        status=status,
                    ) from exc

                if _is_not_found_error(code, status):
                    raise GeminiAPIError(
                        f"Gemini model '{self.model}' was not found (code={code}): {detail}",
                        status_code=code,
                        status=status,
                    ) from exc

                raise GeminiAPIError(
                    f"Gemini API error (code={code}, status={status}): {detail}",
                    status_code=code,
                    status=status,
                ) from exc
            except _TRANSIENT_NETWORK_ERRORS as exc:
                if attempt < self.max_api_retries:
                    delay = self._compute_backoff_delay(attempt)
                    logger.warning(
                        "Transient network error (%s) calling Gemini API on attempt %d/%d; "
                        "retrying in %.2fs.",
                        type(exc).__name__,
                        attempt + 1,
                        total_attempts,
                        delay,
                    )
                    if delay > 0:
                        await asyncio.sleep(delay)
                    continue
                raise GeminiAPIError(
                    f"Network error calling Gemini API after {total_attempts} attempts: {exc}"
                ) from exc

        raise GeminiAPIError("Gemini API request failed unexpectedly after retries.")

    @staticmethod
    def _parse_and_validate(
        response: types.GenerateContentResponse,
        schema: type[T],
    ) -> T:
        """Validate a GenerateContentResponse against the target Pydantic schema."""
        parsed = getattr(response, "parsed", None)
        if isinstance(parsed, schema):
            return parsed

        raw_text = getattr(response, "text", None)
        if raw_text is None or not raw_text.strip():
            raise ValueError(
                f"Model returned an empty response ({_describe_empty_response(response)})."
            )

        cleaned = _strip_code_fences(raw_text)
        data = json.loads(cleaned)
        return schema.model_validate(data)

    async def generate_json(
        self,
        system_prompt: str,
        user_prompt: str,
        schema: type[T],
    ) -> T:
        """Generate structured JSON from Gemini and validate it against a Pydantic schema.

        Args:
            system_prompt: System instructions guiding the model response.
            user_prompt: User prompt requesting the JSON output.
            schema: Pydantic BaseModel subclass defining the expected JSON structure.

        Returns:
            An instance of ``schema`` populated and validated from the model's JSON output.

        Raises:
            TypeError: If ``schema`` is not a Pydantic BaseModel subclass.
            ValueError: If ``user_prompt`` is empty.
            GeminiRateLimitError: If API rate limits persist after retries.
            GeminiAPIError: If the Gemini API request fails.
            GeminiInvalidJSONError: If output remains invalid JSON/schema after retries.
        """
        if not (isinstance(schema, type) and issubclass(schema, BaseModel)):
            raise TypeError("schema must be a Pydantic BaseModel subclass.")
        if not user_prompt or not user_prompt.strip():
            raise ValueError("user_prompt must be a non-empty string.")

        total_attempts = self.max_json_retries + 1
        last_error: Exception | None = None

        for attempt in range(total_attempts):
            instruction = system_prompt.strip()
            if attempt > 0:
                correction_note = (
                    "CRITICAL: Your previous output was invalid JSON or did not match the "
                    "required schema. Respond ONLY with a valid JSON object matching the schema."
                )
                instruction = f"{instruction}\n\n{correction_note}" if instruction else correction_note

            config = types.GenerateContentConfig(
                system_instruction=instruction or None,
                response_mime_type="application/json",
                response_schema=schema,
                temperature=self.temperature,
            )

            response = await self._call_model_with_api_retries(user_prompt, config)

            try:
                return self._parse_and_validate(response, schema)
            except (json.JSONDecodeError, ValidationError, ValueError) as exc:
                last_error = exc
                logger.warning(
                    "Invalid JSON or schema mismatch from model '%s' on attempt %d/%d: %s",
                    self.model,
                    attempt + 1,
                    total_attempts,
                    exc,
                )

        raise GeminiInvalidJSONError(
            f"Failed to obtain valid JSON matching schema '{schema.__name__}' from model "
            f"'{self.model}' after {total_attempts} attempts: {last_error}"
        ) from last_error
