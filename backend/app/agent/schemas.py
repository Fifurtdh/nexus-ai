"""Shared Pydantic schemas for browser agent planning and execution."""

from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class ToolName(str, Enum):
    """Allowed browser and task-control tools available to the planner."""

    navigate = "navigate"
    inspect_page = "inspect_page"
    click = "click"
    type_text = "type_text"
    select_option = "select_option"
    extract_text = "extract_text"
    scroll = "scroll"
    go_back = "go_back"
    take_screenshot = "take_screenshot"
    finish_task = "finish_task"


class Target(BaseModel):
    """Selector-free description of an observed UI element to act on."""

    role: str | None = None
    name: str | None = None
    text: str | None = None
    index: str | None = None


class AgentAction(BaseModel):
    """Single planned action emitted by the planner."""

    tool: ToolName
    target: Target | None = None
    value: str | None = None
    reasoning_summary: str
    expected_result: str
    requires_approval: bool = False


class PageElement(BaseModel):
    """Observed interactive or notable element extracted from the current page."""

    role: str | None = None
    name: str | None = None
    text: str | None = None
    placeholder: str | None = None
    index: str | None = None
    nearby_text: str | None = None


class PageObservation(BaseModel):
    """Snapshot of the current webpage state presented to the planner."""

    url: str
    title: str
    elements: list[PageElement] = Field(default_factory=list)
    visible_text: str = ""


class ActionResult(BaseModel):
    """Outcome of executing a single browser tool step."""

    success: bool
    tool: str
    message: str
    error: str | None = None
    observed_state: PageObservation | None = None
    screenshot_path: str | None = None


class ExecutionEvent(BaseModel):
    """Structured progress or audit event emitted during task execution."""

    event: str
    task_id: str
    step: int
    description: str
    status: str
    evidence: dict[str, Any] | None = None
