"""HTTP and WebSocket API for running one browser agent task at a time."""

from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from .agent.orchestrator import AgentOrchestrator
from .agent.planner import Planner
from .ai.gemini_client import GeminiClient
from .browser.actions import BrowserExecutor

logger = logging.getLogger(__name__)


class CreateTaskRequest(BaseModel):
    instruction: str = Field(min_length=1)
    start_url: str = Field(min_length=1)


class CreateTaskResponse(BaseModel):
    task_id: str


class ApprovalRequest(BaseModel):
    approved: bool


@dataclass
class TaskRecord:
    task_id: str
    instruction: str
    start_url: str
    status: str = "queued"
    summary: dict | None = None
    error: str | None = None
    events: list[dict] = field(default_factory=list)
    latest_screenshot: str | None = None
    condition: asyncio.Condition = field(default_factory=asyncio.Condition)
    orchestrator: AgentOrchestrator | None = None
    runner: asyncio.Task | None = None


app = FastAPI(title="NEXUS AI Agent API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

_tasks: dict[str, TaskRecord] = {}
_active_task_id: str | None = None
_task_lock = asyncio.Lock()


def _get_task(task_id: str) -> TaskRecord:
    task = _tasks.get(task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found.")
    return task


async def _emit_event(record: TaskRecord, event) -> None:
    payload = event.model_dump(mode="json")
    async with record.condition:
        record.events.append(payload)
        if event.event == "awaiting_approval":
            record.status = "awaiting_approval"
        elif event.event == "task_started":
            record.status = "running"
        elif event.event == "task_completed":
            record.status = "completed"
        elif event.event == "task_failed":
            record.status = "failed"
        elif event.event == "task_stopped":
            record.status = "stopped"
        evidence = event.evidence or {}
        if evidence.get("screenshot_path"):
            record.latest_screenshot = evidence["screenshot_path"]
        record.condition.notify_all()


async def _run_task(record: TaskRecord) -> None:
    global _active_task_id
    executor: BrowserExecutor | None = None
    gemini: GeminiClient | None = None
    try:
        executor = BrowserExecutor(headless=True)
        gemini = GeminiClient()
        planner = Planner(gemini)
        orchestrator = AgentOrchestrator(
            executor,
            planner,
            event_callback=lambda event: _emit_event(record, event),
        )
        record.orchestrator = orchestrator
        summary = await orchestrator.run_task(
            task_id=record.task_id,
            instruction=record.instruction,
            start_url=record.start_url,
        )
        record.summary = summary.model_dump(mode="json")
        record.status = summary.status
        for step in reversed(summary.steps):
            if step.result.screenshot_path:
                record.latest_screenshot = step.result.screenshot_path
                break
    except Exception as exc:
        logger.exception("Unable to run task %s", record.task_id)
        record.error = str(exc)
        record.status = "failed"
    finally:
        record.orchestrator = None
        if executor is not None:
            try:
                await executor.close()
            except Exception:
                logger.exception("Could not close executor for task %s", record.task_id)
        if gemini is not None:
            try:
                await gemini.aclose()
            except Exception:
                logger.exception("Could not close Gemini client for task %s", record.task_id)
        async with record.condition:
            record.condition.notify_all()
        async with _task_lock:
            if _active_task_id == record.task_id:
                _active_task_id = None


@app.post("/api/tasks", response_model=CreateTaskResponse, status_code=202)
async def create_task(request: CreateTaskRequest) -> CreateTaskResponse:
    global _active_task_id
    async with _task_lock:
        if _active_task_id is not None:
            raise HTTPException(status_code=409, detail="Another task is already running.")
        task_id = uuid4().hex
        record = TaskRecord(
            task_id=task_id,
            instruction=request.instruction.strip(),
            start_url=request.start_url.strip(),
        )
        _tasks[task_id] = record
        _active_task_id = task_id
        record.runner = asyncio.create_task(_run_task(record), name=f"agent-task-{task_id}")
    return CreateTaskResponse(task_id=task_id)


@app.get("/api/tasks/{task_id}")
async def get_task(task_id: str) -> dict:
    record = _get_task(task_id)
    return {
        "task_id": record.task_id,
        "status": record.status,
        "summary": record.summary,
        "error": record.error,
    }


@app.websocket("/ws/tasks/{task_id}")
async def task_events(websocket: WebSocket, task_id: str) -> None:
    record = _tasks.get(task_id)
    if record is None:
        await websocket.close(code=4404, reason="Task not found")
        return
    await websocket.accept()
    cursor = 0
    try:
        while True:
            async with record.condition:
                await record.condition.wait_for(
                    lambda: cursor < len(record.events)
                    or record.runner is None
                    or record.runner.done()
                )
                pending = record.events[cursor:]
                cursor += len(pending)
                finished = record.runner is None or record.runner.done()
            for event in pending:
                await websocket.send_json(event)
            if finished and cursor >= len(record.events):
                break
    except WebSocketDisconnect:
        return


@app.post("/api/tasks/{task_id}/approve")
async def approve_task(task_id: str, request: ApprovalRequest) -> dict[str, str]:
    record = _get_task(task_id)
    if record.orchestrator is None:
        raise HTTPException(status_code=409, detail="Task is not awaiting approval.")
    try:
        await record.orchestrator.approve_action(task_id, request.approved)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return {"status": "approved" if request.approved else "rejected"}


@app.post("/api/tasks/{task_id}/stop")
async def stop_task(task_id: str) -> dict[str, str]:
    record = _get_task(task_id)
    if record.orchestrator is None:
        raise HTTPException(status_code=409, detail="Task is not running.")
    await record.orchestrator.stop_task(task_id)
    return {"status": "stopping"}


@app.get("/api/tasks/{task_id}/screenshot")
async def latest_screenshot(task_id: str) -> FileResponse:
    record = _get_task(task_id)
    if not record.latest_screenshot:
        raise HTTPException(status_code=404, detail="No screenshot is available yet.")
    screenshot = Path(record.latest_screenshot)
    if not screenshot.is_absolute():
        screenshot = Path.cwd() / screenshot
    if not screenshot.is_file():
        raise HTTPException(status_code=404, detail="Screenshot file not found.")
    return FileResponse(screenshot, media_type="image/png", filename=screenshot.name)
