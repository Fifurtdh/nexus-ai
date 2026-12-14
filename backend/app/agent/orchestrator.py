"""Execution loop, safety gating, recovery, and event orchestration for the browser agent."""

from __future__ import annotations

import asyncio
import contextlib
import inspect
import logging
import re
from collections.abc import Awaitable, Callable, Coroutine
from dataclasses import dataclass, field
from typing import Any, Protocol, TypeVar, runtime_checkable
from urllib.parse import urlparse

from pydantic import BaseModel, Field

from .planner import Planner
from .schemas import (
    ActionResult,
    AgentAction,
    ExecutionEvent,
    PageElement,
    PageObservation,
    Target,
    ToolName,
)

logger = logging.getLogger(__name__)

_T = TypeVar("_T")

EventCallback = Callable[[ExecutionEvent], Awaitable[None] | None]

_MAX_IDENTICAL_FAILURES = 3  # 1 initial failure + max 2 identical repeats
_SENSITIVE_KEYWORDS_RE = re.compile(
    r"\b("
    r"add\s+to\s+cart|add[-_\s]?to[-_\s]?bag|checkout|check\s+out|"
    r"pay\b|pay\s+now|payment|purchase|buy\s+now|place\s+order|"
    r"submit|delete|remove\s+account|confirm\s+order"
    r")\b",
    re.IGNORECASE,
)


@runtime_checkable
class BrowserExecutorProtocol(Protocol):
    """Protocol for browser automation backends executed by AgentOrchestrator."""

    async def inspect_page(self) -> PageObservation:
        """Return the current page URL, title, interactive elements, and visible text."""
        ...

    async def execute_action(self, action: AgentAction) -> ActionResult:
        """Execute a single validated AgentAction and return its outcome."""
        ...

    async def close(self) -> None:
        """Release browser and session resources."""
        ...


class TaskStep(BaseModel):
    """Single step entry pairing a planned action with its execution result."""

    step: int
    action: AgentAction
    result: ActionResult


class TaskSummary(BaseModel):
    """Final execution report returned by AgentOrchestrator.run_task."""

    task_id: str
    status: str
    instruction: str
    steps: list[TaskStep] = Field(default_factory=list)
    final_message: str
    total_actions: int


@dataclass
class _TaskControl:
    stop_requested: bool = False
    stop_event: asyncio.Event = field(default_factory=asyncio.Event)
    approval_event: asyncio.Event | None = None
    approval_decision: bool | None = None


class _TaskStoppedSignal(Exception):
    """Internal control-flow signal raised when stop_task interrupts an operation."""


class _TaskTimeoutSignal(Exception):
    """Internal control-flow signal raised when timeout_seconds elapses."""


def _normalize_optional(value: str | None) -> str:
    return value.strip().lower() if value else ""


def _action_signature(action: AgentAction) -> tuple[str, str, str, str, str | None]:
    """Build a canonical key to detect repeated identical failing actions."""
    target = action.target
    return (
        action.tool.value,
        _normalize_optional(target.role if target else None),
        _normalize_optional(target.name if target else None),
        _normalize_optional(target.text if target else None),
        action.value,
    )


def _target_matches_element(target: Target, element: PageElement) -> bool:
    """Check whether a Target matches an observed PageElement without inventing elements."""
    if target.index is not None:
        if element.index != target.index:
            return False
        if target.role and _normalize_optional(element.role) != _normalize_optional(target.role):
            return False
        if target.name and _normalize_optional(element.name) != _normalize_optional(target.name):
            return False
        if target.text and _normalize_optional(element.text) != _normalize_optional(target.text):
            return False
        return True

    has_role = bool(_normalize_optional(target.role))
    has_name = bool(_normalize_optional(target.name))
    has_text = bool(_normalize_optional(target.text))
    if not (has_role or has_name or has_text):
        return False

    if has_role and _normalize_optional(element.role) != _normalize_optional(target.role):
        return False

    if has_name:
        target_name = _normalize_optional(target.name)
        elem_name = _normalize_optional(element.name)
        elem_placeholder = _normalize_optional(element.placeholder)
        elem_text = _normalize_optional(element.text)
        if elem_name:
            if elem_name != target_name:
                return False
        elif elem_placeholder != target_name and elem_text != target_name:
            return False

    if has_text:
        target_text = _normalize_optional(target.text)
        elem_text = _normalize_optional(element.text)
        elem_name = _normalize_optional(element.name)
        if elem_text:
            if elem_text != target_text:
                return False
        elif elem_name != target_text:
            return False

    return True


def _is_valid_http_url(url: str | None) -> bool:
    """Allow only explicit http/https URLs with a valid host."""
    if not url or not url.strip():
        return False
    parsed = urlparse(url.strip())
    return parsed.scheme.lower() in {"http", "https"} and bool(parsed.netloc)


def _is_sensitive_action(action: AgentAction) -> bool:
    """Detect sensitive side-effecting actions that must never be auto-approved."""
    if action.tool not in {ToolName.click, ToolName.select_option}:
        return False

    candidates: list[str] = []
    if action.target:
        for field_val in (action.target.name, action.target.text):
            if field_val:
                candidates.append(field_val)
    if action.value:
        candidates.append(action.value)

    return any(_SENSITIVE_KEYWORDS_RE.search(text) for text in candidates)


def _validate_action(action: AgentAction, observation: PageObservation) -> str | None:
    """Validate an AgentAction against safety rules and observed elements.

    Returns:
        None if valid, or a clear error string describing why the action was rejected.
    """
    if not isinstance(action.tool, ToolName):
        return f"Unsupported tool: {action.tool!r}"

    if action.tool == ToolName.navigate:
        if not _is_valid_http_url(action.value):
            return f"Invalid navigate URL {action.value!r}; only http/https URLs are allowed."
        return None

    if action.tool in {ToolName.click, ToolName.type_text, ToolName.select_option}:
        if action.target is None:
            return f"Tool '{action.tool.value}' requires a target from observed elements."
        if not any(
            _target_matches_element(action.target, elem) for elem in observation.elements
        ):
            return (
                f"Target {action.target.model_dump()} does not match any element observed on "
                f"{observation.url!r}."
            )
        if action.tool == ToolName.type_text and action.value is None:
            return "Tool 'type_text' requires a non-null string value."
        if action.tool == ToolName.select_option and (
            action.value is None or not action.value.strip()
        ):
            return "Tool 'select_option' requires a non-empty option value."

    return None


class AgentOrchestrator:
    """Coordinates page observation, LLM planning, safety checks, approval, and recovery."""

    def __init__(
        self,
        executor: BrowserExecutorProtocol,
        planner: Planner,
        event_callback: EventCallback | None = None,
    ) -> None:
        self._executor = executor
        self._planner = planner
        self._event_callback = event_callback
        self._tasks: dict[str, _TaskControl] = {}

    async def _emit_event(
        self,
        event_name: str,
        task_id: str,
        step: int,
        description: str,
        status: str,
        evidence: dict[str, Any] | None = None,
    ) -> None:
        if self._event_callback is None:
            return
        event = ExecutionEvent(
            event=event_name,
            task_id=task_id,
            step=step,
            description=description,
            status=status,
            evidence=evidence,
        )
        try:
            maybe_coro = self._event_callback(event)
            if inspect.isawaitable(maybe_coro):
                await maybe_coro
        except Exception:
            logger.exception("Event callback failed while emitting %s", event_name)

    async def _run_cancellable(
        self,
        coro: Coroutine[Any, Any, _T],
        control: _TaskControl,
        deadline: float,
    ) -> _T:
        """Await a coroutine while honoring stop_task and the overall task deadline."""
        if control.stop_requested:
            coro.close()
            raise _TaskStoppedSignal()

        remaining = deadline - asyncio.get_running_loop().time()
        if remaining <= 0:
            coro.close()
            raise _TaskTimeoutSignal()

        work_task = asyncio.create_task(coro)
        stop_task = asyncio.create_task(control.stop_event.wait())
        try:
            done, _ = await asyncio.wait(
                {work_task, stop_task},
                timeout=remaining,
                return_when=asyncio.FIRST_COMPLETED,
            )
            if not done:
                work_task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await work_task
                raise _TaskTimeoutSignal()

            if stop_task in done and control.stop_requested:
                if not work_task.done():
                    work_task.cancel()
                    with contextlib.suppress(asyncio.CancelledError):
                        await work_task
                raise _TaskStoppedSignal()

            return await work_task
        finally:
            if not stop_task.done():
                stop_task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await stop_task

    async def _wait_for_approval(
        self,
        task_id: str,
        step_num: int,
        action: AgentAction,
        control: _TaskControl,
        deadline: float,
    ) -> bool:
        """Emit awaiting_approval and block until approve_action, stop_task, or timeout."""
        approval_event = asyncio.Event()
        control.approval_event = approval_event
        control.approval_decision = None

        try:
            await self._emit_event(
                "awaiting_approval",
                task_id=task_id,
                step=step_num,
                description=f"Awaiting approval for {action.tool.value}: {action.reasoning_summary}",
                status="awaiting_approval",
                evidence={
                    "tool": action.tool.value,
                    "target": action.target.model_dump() if action.target else None,
                    "value": action.value,
                },
            )
            await self._run_cancellable(approval_event.wait(), control, deadline)
            return bool(control.approval_decision)
        finally:
            control.approval_event = None

    async def approve_action(self, task_id: str, approved: bool) -> None:
        """Resume a paused task waiting for user approval."""
        control = self._tasks.get(task_id)
        if control is None:
            raise ValueError(f"Task '{task_id}' is not active.")
        if control.approval_event is None:
            raise ValueError(f"Task '{task_id}' is not currently awaiting approval.")
        control.approval_decision = bool(approved)
        control.approval_event.set()

    async def stop_task(self, task_id: str) -> None:
        """Signal a running task to stop promptly."""
        control = self._tasks.get(task_id)
        if control is None:
            return
        control.stop_requested = True
        control.stop_event.set()
        if control.approval_event is not None:
            control.approval_decision = False
            control.approval_event.set()

    async def _finish_stopped(
        self,
        task_id: str,
        instruction: str,
        steps: list[TaskStep],
        step_num: int,
    ) -> TaskSummary:
        message = "Task stopped by user request."
        await self._emit_event(
            "task_stopped",
            task_id=task_id,
            step=step_num,
            description=message,
            status="stopped",
            evidence={"total_actions": len(steps)},
        )
        return TaskSummary(
            task_id=task_id,
            status="stopped",
            instruction=instruction,
            steps=steps,
            final_message=message,
            total_actions=len(steps),
        )

    async def _finish_failed(
        self,
        task_id: str,
        instruction: str,
        steps: list[TaskStep],
        step_num: int,
        message: str,
    ) -> TaskSummary:
        await self._emit_event(
            "task_failed",
            task_id=task_id,
            step=step_num,
            description=message,
            status="failed",
            evidence={"total_actions": len(steps), "error": message},
        )
        return TaskSummary(
            task_id=task_id,
            status="failed",
            instruction=instruction,
            steps=steps,
            final_message=message,
            total_actions=len(steps),
        )

    async def run_task(
        self,
        task_id: str,
        instruction: str,
        start_url: str,
        max_actions: int = 25,
        require_approval: bool = True,
        timeout_seconds: float = 300,
    ) -> TaskSummary:
        """Run an autonomous browser task until finish, stop, failure, timeout, or limit."""
        if not instruction or not instruction.strip():
            raise ValueError("instruction must be a non-empty string.")
        if max_actions <= 0:
            raise ValueError("max_actions must be greater than 0.")
        if timeout_seconds <= 0:
            raise ValueError("timeout_seconds must be greater than 0.")
        if task_id in self._tasks:
            raise ValueError(f"Task '{task_id}' is already running.")

        control = _TaskControl()
        self._tasks[task_id] = control
        deadline = asyncio.get_running_loop().time() + timeout_seconds

        steps: list[TaskStep] = []
        history: list[ActionResult] = []
        failure_counts: dict[tuple[str, str, str, str, str | None], int] = {}
        step_num = 0

        try:
            await self._emit_event(
                "task_started",
                task_id=task_id,
                step=0,
                description=f"Starting task and navigating to {start_url}",
                status="running",
                evidence={"start_url": start_url},
            )

            if not _is_valid_http_url(start_url):
                return await self._finish_failed(
                    task_id,
                    instruction,
                    steps,
                    step_num,
                    f"Invalid start_url {start_url!r}; only http/https URLs are allowed.",
                )

            initial_nav = AgentAction(
                tool=ToolName.navigate,
                target=None,
                value=start_url,
                reasoning_summary=f"Navigate to initial start URL {start_url}",
                expected_result=f"Page {start_url} loads.",
                requires_approval=False,
            )
            nav_result = await self._run_cancellable(
                self._executor.execute_action(initial_nav),
                control,
                deadline,
            )
            if not nav_result.success:
                reason = nav_result.error or nav_result.message
                await self._emit_event(
                    "action_failed",
                    task_id=task_id,
                    step=0,
                    description=reason,
                    status="failed",
                    evidence={"tool": ToolName.navigate.value, "error": reason},
                )
                return await self._finish_failed(
                    task_id,
                    instruction,
                    steps,
                    0,
                    f"Initial navigation to {start_url} failed: {reason}",
                )

            while len(steps) < max_actions:
                if control.stop_requested:
                    return await self._finish_stopped(task_id, instruction, steps, step_num)

                observation = await self._run_cancellable(
                    self._executor.inspect_page(),
                    control,
                    deadline,
                )

                action = await self._run_cancellable(
                    self._planner.next_action(instruction, observation, history),
                    control,
                    deadline,
                )
                step_num += 1

                sensitive = _is_sensitive_action(action)
                needs_approval = require_approval and (action.requires_approval or sensitive)

                await self._emit_event(
                    "action_requested",
                    task_id=task_id,
                    step=step_num,
                    description=action.reasoning_summary,
                    status="pending",
                    evidence={
                        "tool": action.tool.value,
                        "target": action.target.model_dump() if action.target else None,
                        "value": action.value,
                        "requires_approval": needs_approval,
                    },
                )

                validation_error = _validate_action(action, observation)
                if validation_error is not None:
                    sig = _action_signature(action)
                    failure_counts[sig] = failure_counts.get(sig, 0) + 1
                    invalid_result = ActionResult(
                        success=False,
                        tool=action.tool.value,
                        message="Action rejected by safety validation.",
                        error=validation_error,
                        observed_state=observation,
                    )
                    steps.append(TaskStep(step=step_num, action=action, result=invalid_result))
                    history.append(invalid_result)
                    await self._emit_event(
                        "action_failed",
                        task_id=task_id,
                        step=step_num,
                        description=validation_error,
                        status="failed",
                        evidence={"tool": action.tool.value, "error": validation_error},
                    )
                    if failure_counts[sig] >= _MAX_IDENTICAL_FAILURES:
                        return await self._finish_failed(
                            task_id,
                            instruction,
                            steps,
                            step_num,
                            f"Action failed validation repeatedly ({failure_counts[sig]} times): "
                            f"{validation_error}",
                        )
                    await self._emit_event(
                        "recovery_started",
                        task_id=task_id,
                        step=step_num,
                        description="Replanning after rejected invalid action.",
                        status="recovering",
                        evidence={"tool": action.tool.value, "error": validation_error},
                    )
                    continue

                sig = _action_signature(action)
                if failure_counts.get(sig, 0) >= _MAX_IDENTICAL_FAILURES:
                    repeat_error = (
                        f"Identical action '{action.tool.value}' already failed "
                        f"{failure_counts[sig]} times and cannot be repeated again."
                    )
                    blocked_result = ActionResult(
                        success=False,
                        tool=action.tool.value,
                        message="Blocked repeated identical failing action.",
                        error=repeat_error,
                        observed_state=observation,
                    )
                    steps.append(TaskStep(step=step_num, action=action, result=blocked_result))
                    history.append(blocked_result)
                    await self._emit_event(
                        "action_failed",
                        task_id=task_id,
                        step=step_num,
                        description=repeat_error,
                        status="failed",
                        evidence={"tool": action.tool.value, "error": repeat_error},
                    )
                    return await self._finish_failed(
                        task_id,
                        instruction,
                        steps,
                        step_num,
                        repeat_error,
                    )

                if needs_approval:
                    approved = await self._wait_for_approval(
                        task_id, step_num, action, control, deadline
                    )
                    if not approved:
                        rejection_msg = (
                            f"Action '{action.tool.value}' was rejected by the user. "
                            "Do not repeat it; choose an alternative action or finish."
                        )
                        rejected_result = ActionResult(
                            success=False,
                            tool=action.tool.value,
                            message="Action rejected by user.",
                            error=rejection_msg,
                            observed_state=observation,
                        )
                        steps.append(
                            TaskStep(step=step_num, action=action, result=rejected_result)
                        )
                        history.append(rejected_result)
                        await self._emit_event(
                            "action_failed",
                            task_id=task_id,
                            step=step_num,
                            description="Action rejected by user approval.",
                            status="rejected",
                            evidence={"tool": action.tool.value, "approved": False},
                        )
                        continue

                if action.tool == ToolName.finish_task:
                    final_message = action.value or action.expected_result or "Task completed."
                    finish_result = ActionResult(
                        success=True,
                        tool=ToolName.finish_task.value,
                        message=final_message,
                        observed_state=observation,
                    )
                    steps.append(TaskStep(step=step_num, action=action, result=finish_result))
                    history.append(finish_result)
                    await self._emit_event(
                        "action_completed",
                        task_id=task_id,
                        step=step_num,
                        description=final_message,
                        status="completed",
                        evidence={"tool": ToolName.finish_task.value},
                    )
                    await self._emit_event(
                        "task_completed",
                        task_id=task_id,
                        step=step_num,
                        description=final_message,
                        status="completed",
                        evidence={"total_actions": len(steps)},
                    )
                    return TaskSummary(
                        task_id=task_id,
                        status="completed",
                        instruction=instruction,
                        steps=steps,
                        final_message=final_message,
                        total_actions=len(steps),
                    )

                result = await self._run_cancellable(
                    self._executor.execute_action(action),
                    control,
                    deadline,
                )
                steps.append(TaskStep(step=step_num, action=action, result=result))
                history.append(result)

                if result.success:
                    await self._emit_event(
                        "action_completed",
                        task_id=task_id,
                        step=step_num,
                        description=result.message,
                        status="completed",
                        evidence={
                            "tool": result.tool,
                            "screenshot_path": result.screenshot_path,
                        },
                    )
                else:
                    failure_counts[sig] = failure_counts.get(sig, 0) + 1
                    err_text = result.error or result.message
                    await self._emit_event(
                        "action_failed",
                        task_id=task_id,
                        step=step_num,
                        description=err_text,
                        status="failed",
                        evidence={
                            "tool": result.tool,
                            "error": err_text,
                            "attempt": failure_counts[sig],
                        },
                    )
                    await self._emit_event(
                        "recovery_started",
                        task_id=task_id,
                        step=step_num,
                        description=(
                            f"Action '{action.tool.value}' failed (attempt {failure_counts[sig]}); "
                            "returning error to planner for recovery."
                        ),
                        status="recovering",
                        evidence={
                            "tool": result.tool,
                            "error": err_text,
                            "attempt": failure_counts[sig],
                        },
                    )

            return await self._finish_failed(
                task_id,
                instruction,
                steps,
                step_num,
                f"Maximum action limit ({max_actions}) reached before task completion.",
            )
        except _TaskStoppedSignal:
            return await self._finish_stopped(task_id, instruction, steps, step_num)
        except _TaskTimeoutSignal:
            return await self._finish_failed(
                task_id,
                instruction,
                steps,
                step_num,
                f"Task timed out after {timeout_seconds} seconds.",
            )
        except Exception as exc:
            logger.exception("Unexpected error in AgentOrchestrator.run_task (%s)", task_id)
            return await self._finish_failed(
                task_id,
                instruction,
                steps,
                step_num,
                f"Task failed due to unexpected error: {exc}",
            )
        finally:
            self._tasks.pop(task_id, None)
            with contextlib.suppress(Exception):
                await self._executor.close()
