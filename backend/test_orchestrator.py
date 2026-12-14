"""Pytest suite for AgentOrchestrator using a fake 2-page MockBrowserExecutor."""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import pytest

_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.agent.orchestrator import (  # noqa: E402
    AgentOrchestrator,
    BrowserExecutorProtocol,
    TaskSummary,
)
from app.agent.schemas import (  # noqa: E402
    ActionResult,
    AgentAction,
    ExecutionEvent,
    PageElement,
    PageObservation,
    Target,
    ToolName,
)


class MockBrowserExecutor:
    """Fake 2-page e-commerce browser executor implementing BrowserExecutorProtocol."""

    HOME_URL = "https://shop.example.com"
    RESULTS_URL = "https://shop.example.com/search?q=laptops"

    def __init__(
        self,
        *,
        fail_counts: dict[str, int] | None = None,
        action_delay: float = 0.0,
    ) -> None:
        self.current_url = "about:blank"
        self.search_query = ""
        self.cart_count = 0
        self.saved_for_later = False
        self.closed = False
        self.executed_actions: list[AgentAction] = []
        self._remaining_failures: dict[str, int] = dict(fail_counts or {})
        self._action_delay = action_delay

    def _build_observation(self) -> PageObservation:
        if self.current_url == self.RESULTS_URL:
            extra = " Added AeroBook 14 Laptop to cart." if self.cart_count else ""
            if self.saved_for_later:
                extra += " Saved AeroBook 14 Laptop for later."
            return PageObservation(
                url=self.RESULTS_URL,
                title="Example Shop - Laptops",
                elements=[
                    PageElement(
                        role="link",
                        name="AeroBook 14 Laptop",
                        text="AeroBook 14 Laptop - $899",
                    ),
                    PageElement(
                        role="button",
                        name="Add to cart",
                        text="Add to cart",
                    ),
                    PageElement(
                        role="button",
                        name="Save for later",
                        text="Save for later",
                    ),
                ],
                visible_text=(
                    "Search results for 'laptops': AeroBook 14 Laptop ($899)." + extra
                ),
            )

        return PageObservation(
            url=self.HOME_URL,
            title="Example Shop - Home",
            elements=[
                PageElement(
                    role="textbox",
                    name="Search products",
                    placeholder="Search products",
                ),
                PageElement(
                    role="button",
                    name="Search",
                    text="Search",
                ),
                PageElement(
                    role="button",
                    name="Broken Link",
                    text="Broken Link",
                ),
            ],
            visible_text="Welcome to Example Shop. Search products to find laptops.",
        )

    async def inspect_page(self) -> PageObservation:
        return self._build_observation()

    async def execute_action(self, action: AgentAction) -> ActionResult:
        if self._action_delay > 0:
            await asyncio.sleep(self._action_delay)

        self.executed_actions.append(action)

        if action.tool == ToolName.navigate:
            if action.value in {self.HOME_URL, self.RESULTS_URL}:
                self.current_url = action.value
                obs = self._build_observation()
                return ActionResult(
                    success=True,
                    tool=action.tool.value,
                    message=f"Navigated to {self.current_url}",
                    observed_state=obs,
                )
            return ActionResult(
                success=False,
                tool=action.tool.value,
                message="Navigation failed",
                error=f"Unknown fake URL: {action.value}",
            )

        target_name = action.target.name if action.target else None
        if target_name and self._remaining_failures.get(target_name, 0) > 0:
            self._remaining_failures[target_name] -= 1
            return ActionResult(
                success=False,
                tool=action.tool.value,
                message=f"Failed to execute {action.tool.value} on {target_name}",
                error=f"Simulated element error on '{target_name}'",
                observed_state=self._build_observation(),
            )

        if action.tool == ToolName.type_text and target_name == "Search products":
            self.search_query = action.value or ""
            return ActionResult(
                success=True,
                tool=action.tool.value,
                message=f"Typed '{self.search_query}' into Search products",
                observed_state=self._build_observation(),
            )

        if action.tool == ToolName.click and target_name == "Search":
            if self.search_query.strip().lower() == "laptops":
                self.current_url = self.RESULTS_URL
                return ActionResult(
                    success=True,
                    tool=action.tool.value,
                    message="Clicked Search and loaded laptops results page",
                    observed_state=self._build_observation(),
                )
            return ActionResult(
                success=False,
                tool=action.tool.value,
                message="Search query missing",
                error="Search box was empty before clicking Search",
                observed_state=self._build_observation(),
            )

        if action.tool == ToolName.click and target_name == "Add to cart":
            self.cart_count += 1
            return ActionResult(
                success=True,
                tool=action.tool.value,
                message="Added AeroBook 14 Laptop to cart",
                observed_state=self._build_observation(),
                screenshot_path="screenshots/cart.png",
            )

        if action.tool == ToolName.click and target_name == "Save for later":
            self.saved_for_later = True
            return ActionResult(
                success=True,
                tool=action.tool.value,
                message="Saved AeroBook 14 Laptop for later",
                observed_state=self._build_observation(),
            )

        return ActionResult(
            success=False,
            tool=action.tool.value,
            message="Unsupported mock action",
            error=f"Unhandled action {action.tool.value} target={target_name}",
            observed_state=self._build_observation(),
        )

    async def close(self) -> None:
        self.closed = True


class ScriptedPlanner:
    """Mocked planner returning scripted actions or invoking a dynamic decision callback."""

    def __init__(self, handler) -> None:
        self._handler = handler
        self.calls: list[tuple[str, PageObservation, list[ActionResult]]] = []

    async def next_action(
        self,
        instruction: str,
        observation: PageObservation,
        history: list[ActionResult],
    ) -> AgentAction:
        history_copy = list(history)
        self.calls.append((instruction, observation, history_copy))
        return self._handler(instruction, observation, history_copy, len(self.calls))


def test_mock_executor_satisfies_protocol() -> None:
    assert isinstance(MockBrowserExecutor(), BrowserExecutorProtocol)


@pytest.mark.asyncio
async def test_normal_completion() -> None:
    events: list[ExecutionEvent] = []
    executor = MockBrowserExecutor()

    def decide(
        instruction: str,
        obs: PageObservation,
        history: list[ActionResult],
        call_num: int,
    ) -> AgentAction:
        if obs.url == MockBrowserExecutor.HOME_URL and call_num == 1:
            return AgentAction(
                tool=ToolName.type_text,
                target=Target(role="textbox", name="Search products"),
                value="laptops",
                reasoning_summary="Type laptops in search box",
                expected_result="Search box contains laptops",
            )
        if obs.url == MockBrowserExecutor.HOME_URL:
            return AgentAction(
                tool=ToolName.click,
                target=Target(role="button", name="Search", text="Search"),
                reasoning_summary="Click Search button",
                expected_result="Navigate to laptops search results",
            )
        return AgentAction(
            tool=ToolName.finish_task,
            value="Found AeroBook 14 Laptop ($899) on laptops results page.",
            reasoning_summary="Search results verified",
            expected_result="Task complete",
        )

    planner = ScriptedPlanner(decide)
    orchestrator = AgentOrchestrator(executor, planner, events.append)

    summary = await orchestrator.run_task(
        task_id="task-normal",
        instruction="Find laptops on Example Shop",
        start_url=MockBrowserExecutor.HOME_URL,
    )

    assert isinstance(summary, TaskSummary)
    assert summary.task_id == "task-normal"
    assert summary.status == "completed"
    assert summary.total_actions == 3
    assert len(summary.steps) == 3
    assert "AeroBook 14" in summary.final_message
    assert executor.closed is True

    event_names = [e.event for e in events]
    assert event_names[0] == "task_started"
    assert event_names[-1] == "task_completed"
    assert event_names.count("action_requested") == 3
    assert event_names.count("action_completed") == 3


@pytest.mark.asyncio
async def test_failing_action_followed_by_recovery() -> None:
    events: list[ExecutionEvent] = []
    executor = MockBrowserExecutor(fail_counts={"Broken Link": 1})

    def decide(
        instruction: str,
        obs: PageObservation,
        history: list[ActionResult],
        call_num: int,
    ) -> AgentAction:
        if call_num == 1:
            return AgentAction(
                tool=ToolName.click,
                target=Target(role="button", name="Broken Link", text="Broken Link"),
                reasoning_summary="Try broken link first",
                expected_result="Page responds",
            )
        if call_num == 2:
            assert history[-1].success is False
            assert "Simulated element error" in (history[-1].error or "")
            return AgentAction(
                tool=ToolName.type_text,
                target=Target(role="textbox", name="Search products"),
                value="laptops",
                reasoning_summary="Recover by searching instead",
                expected_result="Search box filled",
            )
        if call_num == 3:
            return AgentAction(
                tool=ToolName.click,
                target=Target(role="button", name="Search", text="Search"),
                reasoning_summary="Submit search",
                expected_result="Results page loads",
            )
        return AgentAction(
            tool=ToolName.finish_task,
            value="Recovered and loaded laptops page.",
            reasoning_summary="Goal achieved after recovery",
            expected_result="Done",
        )

    planner = ScriptedPlanner(decide)
    orchestrator = AgentOrchestrator(executor, planner, events.append)

    summary = await orchestrator.run_task(
        task_id="task-recover",
        instruction="Find laptops",
        start_url=MockBrowserExecutor.HOME_URL,
    )

    assert summary.status == "completed"
    assert summary.steps[0].result.success is False
    assert "action_failed" in [e.event for e in events]
    assert "recovery_started" in [e.event for e in events]
    assert events[-1].event == "task_completed"


@pytest.mark.asyncio
async def test_same_failing_action_limit_emits_task_failed() -> None:
    events: list[ExecutionEvent] = []
    executor = MockBrowserExecutor(fail_counts={"Broken Link": 10})

    def always_fail(*_args) -> AgentAction:
        return AgentAction(
            tool=ToolName.click,
            target=Target(role="button", name="Broken Link", text="Broken Link"),
            reasoning_summary="Click Broken Link",
            expected_result="Works",
        )

    planner = ScriptedPlanner(always_fail)
    orchestrator = AgentOrchestrator(executor, planner, events.append)

    summary = await orchestrator.run_task(
        task_id="task-fail-limit",
        instruction="Click broken link",
        start_url=MockBrowserExecutor.HOME_URL,
        max_actions=10,
    )

    assert summary.status == "failed"
    broken_executions = [
        a for a in executor.executed_actions if a.target and a.target.name == "Broken Link"
    ]
    # 1 initial attempt + max 2 identical repeats = 3 total executions
    assert len(broken_executions) == 3
    assert events[-1].event == "task_failed"


@pytest.mark.asyncio
async def test_approval_pause_then_approve() -> None:
    events: list[ExecutionEvent] = []
    awaiting_event = asyncio.Event()
    executor = MockBrowserExecutor()

    async def on_event(ev: ExecutionEvent) -> None:
        events.append(ev)
        if ev.event == "awaiting_approval":
            awaiting_event.set()

    def decide(
        instruction: str,
        obs: PageObservation,
        history: list[ActionResult],
        call_num: int,
    ) -> AgentAction:
        if obs.url == MockBrowserExecutor.HOME_URL and call_num == 1:
            return AgentAction(
                tool=ToolName.type_text,
                target=Target(role="textbox", name="Search products"),
                value="laptops",
                reasoning_summary="Type laptops",
                expected_result="Query typed",
            )
        if obs.url == MockBrowserExecutor.HOME_URL:
            return AgentAction(
                tool=ToolName.click,
                target=Target(role="button", name="Search", text="Search"),
                reasoning_summary="Click Search",
                expected_result="Page 2 loads",
            )
        if executor.cart_count == 0:
            return AgentAction(
                tool=ToolName.click,
                target=Target(role="button", name="Add to cart", text="Add to cart"),
                reasoning_summary="Add AeroBook 14 Laptop to cart",
                expected_result="Item added to cart",
                requires_approval=True,
            )
        return AgentAction(
            tool=ToolName.finish_task,
            value="Added laptop to cart after approval.",
            reasoning_summary="Cart updated",
            expected_result="Done",
        )

    planner = ScriptedPlanner(decide)
    orchestrator = AgentOrchestrator(executor, planner, on_event)

    task = asyncio.create_task(
        orchestrator.run_task(
            task_id="task-approve",
            instruction="Search for laptops and add the first one to cart",
            start_url=MockBrowserExecutor.HOME_URL,
        )
    )

    await asyncio.wait_for(awaiting_event.wait(), timeout=2.0)
    assert executor.cart_count == 0
    await orchestrator.approve_action("task-approve", True)

    summary = await asyncio.wait_for(task, timeout=2.0)
    assert summary.status == "completed"
    assert executor.cart_count == 1
    assert "awaiting_approval" in [e.event for e in events]
    assert events[-1].event == "task_completed"


@pytest.mark.asyncio
async def test_approval_reject_replans() -> None:
    events: list[ExecutionEvent] = []
    awaiting_event = asyncio.Event()
    executor = MockBrowserExecutor()

    async def on_event(ev: ExecutionEvent) -> None:
        events.append(ev)
        if ev.event == "awaiting_approval":
            awaiting_event.set()

    def decide(
        instruction: str,
        obs: PageObservation,
        history: list[ActionResult],
        call_num: int,
    ) -> AgentAction:
        if obs.url == MockBrowserExecutor.HOME_URL and call_num == 1:
            return AgentAction(
                tool=ToolName.type_text,
                target=Target(role="textbox", name="Search products"),
                value="laptops",
                reasoning_summary="Type laptops",
                expected_result="Query typed",
            )
        if obs.url == MockBrowserExecutor.HOME_URL:
            return AgentAction(
                tool=ToolName.click,
                target=Target(role="button", name="Search", text="Search"),
                reasoning_summary="Click Search",
                expected_result="Page 2 loads",
            )
        if any(r.error and "rejected" in r.error.lower() for r in history):
            if not executor.saved_for_later:
                return AgentAction(
                    tool=ToolName.click,
                    target=Target(
                        role="button", name="Save for later", text="Save for later"
                    ),
                    reasoning_summary="Replan after user rejected add to cart",
                    expected_result="Item saved for later instead",
                )
            return AgentAction(
                tool=ToolName.finish_task,
                value="Saved laptop for later because add to cart was rejected.",
                reasoning_summary="Fallback completed",
                expected_result="Done",
            )
        return AgentAction(
            tool=ToolName.click,
            target=Target(role="button", name="Add to cart", text="Add to cart"),
            reasoning_summary="Add first laptop to cart",
            expected_result="Item added to cart",
            requires_approval=True,
        )

    planner = ScriptedPlanner(decide)
    orchestrator = AgentOrchestrator(executor, planner, on_event)

    task = asyncio.create_task(
        orchestrator.run_task(
            task_id="task-reject",
            instruction="Add first laptop to cart",
            start_url=MockBrowserExecutor.HOME_URL,
        )
    )

    await asyncio.wait_for(awaiting_event.wait(), timeout=2.0)
    await orchestrator.approve_action("task-reject", False)

    summary = await asyncio.wait_for(task, timeout=2.0)
    assert summary.status == "completed"
    assert executor.cart_count == 0
    assert executor.saved_for_later is True
    assert any(e.event == "action_failed" and e.status == "rejected" for e in events)
    assert events[-1].event == "task_completed"


@pytest.mark.asyncio
async def test_stop_task() -> None:
    events: list[ExecutionEvent] = []
    awaiting_event = asyncio.Event()
    executor = MockBrowserExecutor()

    async def on_event(ev: ExecutionEvent) -> None:
        events.append(ev)
        if ev.event == "awaiting_approval":
            awaiting_event.set()

    def decide(*_args) -> AgentAction:
        return AgentAction(
            tool=ToolName.click,
            target=Target(role="button", name="Search", text="Search"),
            reasoning_summary="Click Search (approval gated for stop test)",
            expected_result="Search clicked",
            requires_approval=True,
        )

    planner = ScriptedPlanner(decide)
    orchestrator = AgentOrchestrator(executor, planner, on_event)

    task = asyncio.create_task(
        orchestrator.run_task(
            task_id="task-stop",
            instruction="Search products",
            start_url=MockBrowserExecutor.HOME_URL,
        )
    )

    await asyncio.wait_for(awaiting_event.wait(), timeout=2.0)
    await orchestrator.stop_task("task-stop")

    summary = await asyncio.wait_for(task, timeout=2.0)
    assert summary.status == "stopped"
    assert events[-1].event == "task_stopped"
    assert executor.closed is True
    assert len(executor.executed_actions) == 1  # only initial start_url navigate


@pytest.mark.asyncio
async def test_max_actions_limit() -> None:
    events: list[ExecutionEvent] = []
    executor = MockBrowserExecutor()

    def loop_forever(*_args) -> AgentAction:
        return AgentAction(
            tool=ToolName.type_text,
            target=Target(role="textbox", name="Search products"),
            value="laptops",
            reasoning_summary="Keep typing laptops",
            expected_result="Text entered",
        )

    planner = ScriptedPlanner(loop_forever)
    orchestrator = AgentOrchestrator(executor, planner, events.append)

    summary = await orchestrator.run_task(
        task_id="task-max",
        instruction="Loop until max_actions",
        start_url=MockBrowserExecutor.HOME_URL,
        max_actions=3,
    )

    assert summary.status == "failed"
    assert summary.total_actions == 3
    assert len(summary.steps) == 3
    assert "Maximum action limit (3)" in summary.final_message
    assert events[-1].event == "task_failed"


@pytest.mark.asyncio
async def test_safety_rejects_invalid_and_never_auto_approves_sensitive() -> None:
    events: list[ExecutionEvent] = []
    awaiting_event = asyncio.Event()
    executor = MockBrowserExecutor()

    async def on_event(ev: ExecutionEvent) -> None:
        events.append(ev)
        if ev.event == "awaiting_approval":
            awaiting_event.set()

    def decide(
        instruction: str,
        obs: PageObservation,
        history: list[ActionResult],
        call_num: int,
    ) -> AgentAction:
        if call_num == 1:
            # Invalid invented element that is not in observation.elements
            return AgentAction(
                tool=ToolName.click,
                target=Target(role="button", name="Nonexistent Button"),
                reasoning_summary="Invented element",
                expected_result="Should be rejected by safety check",
            )
        if call_num == 2:
            # Invalid javascript URL
            return AgentAction(
                tool=ToolName.navigate,
                value="javascript:alert(1)",
                reasoning_summary="Malicious scheme",
                expected_result="Should be rejected by safety check",
            )
        if obs.url == MockBrowserExecutor.HOME_URL and call_num == 3:
            return AgentAction(
                tool=ToolName.type_text,
                target=Target(role="textbox", name="Search products"),
                value="laptops",
                reasoning_summary="Valid search input",
                expected_result="Input filled",
            )
        if obs.url == MockBrowserExecutor.HOME_URL:
            return AgentAction(
                tool=ToolName.click,
                target=Target(role="button", name="Search", text="Search"),
                reasoning_summary="Valid search click",
                expected_result="Page 2 loads",
            )
        if executor.cart_count == 0:
            # Planner omitted requires_approval=True on sensitive Add to cart action
            return AgentAction(
                tool=ToolName.click,
                target=Target(role="button", name="Add to cart", text="Add to cart"),
                reasoning_summary="Add item to cart",
                expected_result="Cart incremented",
                requires_approval=False,
            )
        return AgentAction(
            tool=ToolName.finish_task,
            value="Done safely",
            reasoning_summary="Complete",
            expected_result="Done",
        )

    planner = ScriptedPlanner(decide)
    orchestrator = AgentOrchestrator(executor, planner, on_event)

    task = asyncio.create_task(
        orchestrator.run_task(
            task_id="task-safety",
            instruction="Test safety rules",
            start_url=MockBrowserExecutor.HOME_URL,
        )
    )

    await asyncio.wait_for(awaiting_event.wait(), timeout=2.0)
    # Must NOT have auto-approved Add to cart even though planner set requires_approval=False
    assert executor.cart_count == 0
    await orchestrator.approve_action("task-safety", True)

    summary = await asyncio.wait_for(task, timeout=2.0)
    assert summary.status == "completed"
    assert executor.cart_count == 1
    assert not any(
        a.target and a.target.name == "Nonexistent Button"
        for a in executor.executed_actions
    )
    assert not any(
        a.tool == ToolName.navigate and a.value == "javascript:alert(1)"
        for a in executor.executed_actions
    )


@pytest.mark.asyncio
async def test_timeout_expires_without_auto_approving() -> None:
    events: list[ExecutionEvent] = []
    executor = MockBrowserExecutor()

    def decide(*_args) -> AgentAction:
        return AgentAction(
            tool=ToolName.click,
            target=Target(role="button", name="Add to cart", text="Add to cart"),
            reasoning_summary="Add item to cart",
            expected_result="Needs approval",
            requires_approval=True,
        )

    planner = ScriptedPlanner(decide)
    orchestrator = AgentOrchestrator(executor, planner, events.append)

    summary = await orchestrator.run_task(
        task_id="task-timeout",
        instruction="Add item to cart",
        start_url=MockBrowserExecutor.RESULTS_URL,
        timeout_seconds=0.05,
    )

    assert summary.status == "failed"
    assert "timed out" in summary.final_message.lower()
    assert executor.cart_count == 0
    assert events[-1].event == "task_failed"

