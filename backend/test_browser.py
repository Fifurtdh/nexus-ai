"""Live integration test script for BrowserManager, dom_inspector, and BrowserExecutor."""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.agent.orchestrator import BrowserExecutorProtocol  # noqa: E402
from app.agent.schemas import AgentAction, Target, ToolName  # noqa: E402
from app.browser.actions import BrowserExecutor  # noqa: E402


async def main() -> int:
    """Exercise live navigation, inspection, clicking, text extraction, screenshot, and missing-element error."""
    executor = BrowserExecutor(screenshots_dir="screenshots")
    assert isinstance(executor, BrowserExecutorProtocol)

    try:
        print("=== 1. Navigate to https://example.com ===")
        nav_result = await executor.execute_action(
            AgentAction(
                tool=ToolName.navigate,
                value="https://example.com",
                reasoning_summary="Open https://example.com",
                expected_result="Example Domain page loads",
            )
        )
        print(f"nav_result.success={nav_result.success}, url={nav_result.observed_state.url if nav_result.observed_state else None}")
        assert nav_result.success is True, nav_result.error
        assert nav_result.screenshot_path and Path(nav_result.screenshot_path).is_file()

        print("\n=== 2. Inspect page ===")
        obs = await executor.inspect_page()
        print(f"title={obs.title!r}, elements={len(obs.elements)}")
        for elem in obs.elements:
            print(" ", elem.model_dump())

        print("\n=== 3. Click 'More information' / 'Learn more' link ===")
        link_elem = next(
            (
                el
                for el in obs.elements
                if el.role == "link"
                and any(
                    phrase in (el.name or el.text or "").lower()
                    for phrase in ("more information", "learn more")
                )
            ),
            None,
        )
        link_name = (link_elem.name or link_elem.text) if link_elem else "More information"
        print(f"Clicking observed link target: {link_name!r}")
        click_result = await executor.execute_action(
            AgentAction(
                tool=ToolName.click,
                target=Target(role="link", name=link_name),
                reasoning_summary=f"Click the {link_name} link",
                expected_result="Navigate to IANA reserved domains page",
            )
        )
        print(
            f"click_result.success={click_result.success}, "
            f"url={click_result.observed_state.url if click_result.observed_state else None}, "
            f"error={click_result.error}"
        )
        assert click_result.success is True, click_result.error
        assert click_result.observed_state is not None
        assert click_result.screenshot_path and Path(click_result.screenshot_path).is_file()

        print("\n=== 4. Extract text ===")
        extract_result = await executor.execute_action(
            AgentAction(
                tool=ToolName.extract_text,
                reasoning_summary="Extract visible text from destination page",
                expected_result="Visible body text returned",
            )
        )
        print(f"extract_result.success={extract_result.success}, preview={extract_result.message[:160]!r}")
        assert extract_result.success is True, extract_result.error
        assert len(extract_result.message.strip()) > 0

        print("\n=== 5. Take screenshot ===")
        shot_result = await executor.execute_action(
            AgentAction(
                tool=ToolName.take_screenshot,
                reasoning_summary="Capture screenshot of destination page",
                expected_result="Screenshot saved to screenshots/step-N.png",
            )
        )
        print(f"shot_result.success={shot_result.success}, path={shot_result.screenshot_path}")
        assert shot_result.success is True, shot_result.error
        assert shot_result.screenshot_path and Path(shot_result.screenshot_path).is_file()

        print("\n=== 6. Test missing button returns success=False ===")
        missing_result = await executor.execute_action(
            AgentAction(
                tool=ToolName.click,
                target=Target(role="button", name="Nonexistent Button"),
                reasoning_summary="Attempt to click a missing button",
                expected_result="Fails cleanly with success=False",
            )
        )
        print(f"missing_result.success={missing_result.success}, error={missing_result.error}")
        assert missing_result.success is False
        assert missing_result.error is not None

        print("\nAll browser checks passed.")
        return 0
    finally:
        await executor.close()


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
