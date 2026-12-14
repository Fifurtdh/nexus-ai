"""Command-line entry point for running a browser agent task."""

from __future__ import annotations

import argparse
import asyncio
import json
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from app.agent.orchestrator import AgentOrchestrator, TaskSummary
from app.agent.planner import Planner
from app.ai.gemini_client import GeminiClient
from app.browser.actions import BrowserExecutor


def _timestamp() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Run a browser task with the Gemini agent.")
    parser.add_argument("--instruction", required=True, help="What the browser agent should do")
    parser.add_argument("--start-url", required=True, help="HTTP or HTTPS URL to open")
    parser.add_argument("--max-actions", type=int, default=25, help="Maximum planned actions (default: 25)")
    return parser.parse_args()


async def _save_summary(summary: TaskSummary) -> Path:
    reports_dir = Path(__file__).resolve().parent / "reports"
    reports_dir.mkdir(parents=True, exist_ok=True)
    report_path = reports_dir / f"{summary.task_id}.json"
    report_path.write_text(
        json.dumps(summary.model_dump(mode="json"), indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return report_path


async def _run(args: argparse.Namespace) -> int:
    task_id = uuid4().hex
    executor = BrowserExecutor(headless=True)
    gemini: GeminiClient | None = None
    orchestrator: AgentOrchestrator | None = None

    async def handle_approval(event) -> None:
        try:
            answer = await asyncio.to_thread(input, "Approve? (y/n) ")
        except (EOFError, KeyboardInterrupt):
            answer = "n"
        approved = answer.strip().lower() == "y"
        if orchestrator is not None:
            await orchestrator.approve_action(event.task_id, approved)

    async def on_event(event) -> None:
        description = " ".join(event.description.split())
        print(
            f"[{_timestamp()}] {event.event} (step {event.step}, {event.status}): {description}",
            flush=True,
        )
        if event.event == "awaiting_approval":
            # Console input runs in a worker thread so the asyncio task can keep progressing.
            asyncio.create_task(handle_approval(event))

    try:
        gemini = GeminiClient()
        planner = Planner(gemini)
        orchestrator = AgentOrchestrator(executor, planner, event_callback=on_event)
        summary = await orchestrator.run_task(
            task_id=task_id,
            instruction=args.instruction,
            start_url=args.start_url,
            max_actions=args.max_actions,
        )
        print("\nFinal TaskSummary:")
        print(summary.model_dump_json(indent=2))
        report_path = await _save_summary(summary)
        print(f"Saved report: {report_path}")
        return 0 if summary.status == "completed" else 1
    finally:
        await executor.close()
        if gemini is not None:
            await gemini.aclose()


def main() -> int:
    args = _parse_args()
    return asyncio.run(_run(args))


if __name__ == "__main__":
    raise SystemExit(main())
