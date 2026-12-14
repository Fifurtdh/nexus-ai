"""Playwright implementation of BrowserExecutorProtocol for agent actions."""

from __future__ import annotations

import contextlib
import re
from collections.abc import Iterable
from pathlib import Path

from playwright.async_api import (
    Error as PlaywrightError,
    Locator,
    Page,
    TimeoutError as PlaywrightTimeoutError,
)

from ..agent.schemas import ActionResult, AgentAction, PageObservation, Target, ToolName
from .dom_inspector import inspect
from .manager import BrowserManager, URLSecurityError

_INDEX_TOKEN_RE = re.compile(r"^\s*\[?#?(e\d+)\]?\s*$", re.IGNORECASE)
_SCROLL_KEY_MAP = {
    "down": "PageDown",
    "up": "PageUp",
    "top": "Home",
    "bottom": "End",
}


class _AmbiguousTargetError(ValueError):
    """Raised when a target matches multiple visible elements on the page."""


class _MissingTargetError(ValueError):
    """Raised when a target matches no visible elements on the page."""


class _DisabledTargetError(ValueError):
    """Raised when a resolved target element is disabled."""


class BrowserExecutor:
    """Executes AgentAction commands using Playwright Chromium and BrowserManager."""

    def __init__(
        self,
        manager: BrowserManager | None = None,
        *,
        screenshots_dir: str | Path = "screenshots",
        headless: bool = False,
        allowed_domains: Iterable[str] | None = None,
        action_timeout_ms: int = 10000,
    ) -> None:
        self._manager = manager or BrowserManager(
            headless=headless,
            allowed_domains=allowed_domains,
        )
        self._screenshots_dir = Path(screenshots_dir)
        self._action_timeout_ms = action_timeout_ms
        self._step_counter = 0

    async def _ensure_page(self) -> Page:
        if not self._manager.is_started:
            return await self._manager.start()
        return self._manager.page

    async def inspect_page(self) -> PageObservation:
        """Inspect the active page and return its structured PageObservation."""
        page = await self._ensure_page()
        return await inspect(page)

    async def _wait_for_settle(self, page: Page) -> None:
        """Wait briefly for DOM load and network activity to settle after interaction."""
        with contextlib.suppress(PlaywrightTimeoutError):
            await page.wait_for_load_state("domcontentloaded", timeout=5000)
        with contextlib.suppress(PlaywrightTimeoutError):
            await page.wait_for_load_state("networkidle", timeout=2000)

    async def _capture_screenshot(self, step_num: int) -> str | None:
        """Save a step screenshot if a page is active, returning its POSIX path."""
        if not self._manager.is_started:
            return None
        self._screenshots_dir.mkdir(parents=True, exist_ok=True)
        path = self._screenshots_dir / f"step-{step_num}.png"
        try:
            await self._manager.page.screenshot(path=str(path))
        except PlaywrightError:
            return None
        return path.as_posix()

    @staticmethod
    def _extract_index_token(target: Target) -> str | None:
        explicit_index = target.index
        if isinstance(explicit_index, str):
            match = _INDEX_TOKEN_RE.match(explicit_index)
            if match:
                return match.group(1).lower()
            raise _MissingTargetError(f"Invalid target index {explicit_index!r}.")
        return None

    @staticmethod
    async def _indexed_element_matches(locator: Locator, target: Target) -> bool:
        """Verify an indexed node still has the observed role and accessible name."""
        if not target.role and not target.name:
            return False
        actual = await locator.evaluate(
            """el => {
                const clean = value => {
                    if (!value) return null;
                    const text = String(value).replace(/\\s+/g, ' ').trim();
                    return text || null;
                };
                const explicitRole = clean(el.getAttribute('role'));
                const tag = el.tagName.toLowerCase();
                let role = explicitRole ? explicitRole.toLowerCase() : null;
                if (!role) {
                    if (tag === 'a') role = 'link';
                    else if (tag === 'button') role = 'button';
                    else if (tag === 'textarea') role = 'textbox';
                    else if (tag === 'select') role = el.multiple || el.size > 1 ? 'listbox' : 'combobox';
                    else if (tag === 'input') {
                        const type = (el.getAttribute('type') || 'text').toLowerCase();
                        role = ['submit', 'button', 'reset'].includes(type) ? 'button'
                            : type === 'search' ? 'searchbox'
                            : type === 'checkbox' ? 'checkbox'
                            : type === 'radio' ? 'radio' : 'textbox';
                    }
                }
                let name = clean(el.getAttribute('aria-label'));
                if (!name) {
                    const ids = clean(el.getAttribute('aria-labelledby'));
                    if (ids) name = ids.split(/\\s+/).map(id => document.getElementById(id))
                        .filter(Boolean).map(ref => clean(ref.innerText || ref.textContent))
                        .filter(Boolean).join(' ') || null;
                }
                if (!name && el.labels && el.labels.length) {
                    name = Array.from(el.labels).map(label => clean(label.innerText || label.textContent))
                        .filter(Boolean).join(' ') || null;
                }
                if (!name && tag === 'input' && ['submit', 'button', 'reset'].includes(
                    (el.getAttribute('type') || 'text').toLowerCase()))
                    name = clean(el.value);
                if (!name && (role === 'button' || role === 'link'))
                    name = clean(el.innerText || el.textContent);
                if (!name && (role === 'button' || role === 'link'))
                    name = clean(el.querySelector('img[alt]')?.getAttribute('alt'));
                if (!name) name = clean(el.getAttribute('title'));
                if (name) name = name.slice(0, 200);
                return {role, name};
            }"""
        )
        if target.role and (actual.get("role") or "").lower() != target.role.strip().lower():
            return False
        if target.name and actual.get("name") != target.name:
            return False
        return True

    async def _check_locator_pair(
        self,
        exact_locator: Locator,
        fuzzy_locator: Locator | None,
        strategy_label: str,
    ) -> Locator | None:
        """Check exact locator first, then fuzzy locator; raise on ambiguity."""
        exact_visible = exact_locator.filter(visible=True)
        exact_count = await exact_visible.count()
        if exact_count == 1:
            return exact_visible.first
        if exact_count > 1:
            raise _AmbiguousTargetError(
                f"Ambiguous target via {strategy_label} (exact): matched {exact_count} "
                "visible elements. Disambiguate using an element index."
            )

        if fuzzy_locator is not None:
            fuzzy_visible = fuzzy_locator.filter(visible=True)
            fuzzy_count = await fuzzy_visible.count()
            if fuzzy_count == 1:
                return fuzzy_visible.first
            if fuzzy_count > 1:
                raise _AmbiguousTargetError(
                    f"Ambiguous target via {strategy_label}: matched {fuzzy_count} "
                    "visible elements. Disambiguate using an element index."
                )

        return None

    async def _resolve_locator(self, page: Page, target: Target | None) -> Locator:
        """Resolve a Target to a single enabled visible Locator in strict priority order."""
        if target is None:
            raise _MissingTargetError("Target is required for this action.")

        index_token = self._extract_index_token(target)
        if index_token is not None:
            idx_locator = page.locator(f'[data-nexus-idx="{index_token}"]').filter(
                visible=True
            )
            idx_count = await idx_locator.count()
            if idx_count == 1:
                resolved = idx_locator.first
                if not await self._indexed_element_matches(resolved, target):
                    raise _MissingTargetError(
                        f"Target index [{index_token}] is stale or its role/name no longer match."
                    )
                if await resolved.is_disabled():
                    raise _DisabledTargetError(
                        f"Target element [{index_token}] is disabled."
                    )
                return resolved
            if idx_count > 1:
                raise _AmbiguousTargetError(
                    f"Ambiguous target index [{index_token}]: matched {idx_count} elements."
                )
            raise _MissingTargetError(
                f"Target index [{index_token}] is stale or no longer present."
            )

        lookup_label = (target.name or target.text or "").strip()
        lookup_text = (target.text or target.name or "").strip()
        role = target.role.strip().lower() if target.role else None

        # Priority 1: get_by_role + name
        if role:
            try:
                if lookup_label:
                    matched = await self._check_locator_pair(
                        page.get_by_role(role, name=lookup_label, exact=True),
                        page.get_by_role(role, name=lookup_label, exact=False),
                        f"get_by_role({role!r}, name={lookup_label!r})",
                    )
                else:
                    matched = await self._check_locator_pair(
                        page.get_by_role(role),
                        None,
                        f"get_by_role({role!r})",
                    )
                if matched is not None:
                    if await matched.is_disabled():
                        raise _DisabledTargetError(
                            f"Target {target.model_dump()} is disabled."
                        )
                    return matched
            except PlaywrightError:
                pass

        # Priority 2: get_by_label
        if lookup_label:
            matched = await self._check_locator_pair(
                page.get_by_label(lookup_label, exact=True),
                page.get_by_label(lookup_label, exact=False),
                f"get_by_label({lookup_label!r})",
            )
            if matched is not None:
                if await matched.is_disabled():
                    raise _DisabledTargetError(
                        f"Target {target.model_dump()} is disabled."
                    )
                return matched

        # Priority 3: get_by_placeholder
        if lookup_label:
            matched = await self._check_locator_pair(
                page.get_by_placeholder(lookup_label, exact=True),
                page.get_by_placeholder(lookup_label, exact=False),
                f"get_by_placeholder({lookup_label!r})",
            )
            if matched is not None:
                if await matched.is_disabled():
                    raise _DisabledTargetError(
                        f"Target {target.model_dump()} is disabled."
                    )
                return matched

        # Priority 4: get_by_text
        if lookup_text:
            matched = await self._check_locator_pair(
                page.get_by_text(lookup_text, exact=True),
                page.get_by_text(lookup_text, exact=False),
                f"get_by_text({lookup_text!r})",
            )
            if matched is not None:
                if await matched.is_disabled():
                    raise _DisabledTargetError(
                        f"Target {target.model_dump()} is disabled."
                    )
                return matched

        raise _MissingTargetError(
            f"Target element not found or not visible: {target.model_dump()}"
        )

    async def execute_action(self, action: AgentAction) -> ActionResult:
        """Execute a single AgentAction, capture a screenshot, and return ActionResult."""
        self._step_counter += 1
        step_num = self._step_counter
        tool_name = action.tool.value

        try:
            if action.tool == ToolName.navigate:
                if not action.value or not action.value.strip():
                    raise ValueError("navigate requires a non-empty URL in action.value.")
                await self._ensure_page()
                await self._manager.goto(action.value)
                await self._wait_for_settle(self._manager.page)
                observation = await inspect(self._manager.page)
                screenshot_path = await self._capture_screenshot(step_num)
                return ActionResult(
                    success=True,
                    tool=tool_name,
                    message=f"Navigated to {observation.url}",
                    observed_state=observation,
                    screenshot_path=screenshot_path,
                )

            page = await self._ensure_page()

            if action.tool == ToolName.inspect_page:
                observation = await inspect(page)
                screenshot_path = await self._capture_screenshot(step_num)
                return ActionResult(
                    success=True,
                    tool=tool_name,
                    message=f"Inspected page {observation.url} ({len(observation.elements)} elements)",
                    observed_state=observation,
                    screenshot_path=screenshot_path,
                )

            if action.tool == ToolName.click:
                locator = await self._resolve_locator(page, action.target)
                await locator.click(timeout=self._action_timeout_ms)
                await self._wait_for_settle(page)
                observation = await inspect(page)
                screenshot_path = await self._capture_screenshot(step_num)
                return ActionResult(
                    success=True,
                    tool=tool_name,
                    message=f"Clicked target on {observation.url}",
                    observed_state=observation,
                    screenshot_path=screenshot_path,
                )

            if action.tool == ToolName.type_text:
                if action.value is None:
                    raise ValueError("type_text requires a string value in action.value.")
                locator = await self._resolve_locator(page, action.target)
                await locator.fill(action.value, timeout=self._action_timeout_ms)
                await self._wait_for_settle(page)
                observation = await inspect(page)
                screenshot_path = await self._capture_screenshot(step_num)
                return ActionResult(
                    success=True,
                    tool=tool_name,
                    message=f"Typed text into target on {observation.url}",
                    observed_state=observation,
                    screenshot_path=screenshot_path,
                )

            if action.tool == ToolName.select_option:
                if not action.value or not action.value.strip():
                    raise ValueError("select_option requires an option label/value in action.value.")
                locator = await self._resolve_locator(page, action.target)
                await locator.select_option(
                    action.value, timeout=self._action_timeout_ms
                )
                await self._wait_for_settle(page)
                observation = await inspect(page)
                screenshot_path = await self._capture_screenshot(step_num)
                return ActionResult(
                    success=True,
                    tool=tool_name,
                    message=f"Selected option '{action.value}' on {observation.url}",
                    observed_state=observation,
                    screenshot_path=screenshot_path,
                )

            if action.tool == ToolName.extract_text:
                if action.target is not None:
                    locator = await self._resolve_locator(page, action.target)
                    extracted = (await locator.inner_text(timeout=self._action_timeout_ms)).strip()
                else:
                    observation = await inspect(page)
                    extracted = observation.visible_text
                    screenshot_path = await self._capture_screenshot(step_num)
                    return ActionResult(
                        success=True,
                        tool=tool_name,
                        message=extracted,
                        observed_state=observation,
                        screenshot_path=screenshot_path,
                    )
                observation = await inspect(page)
                screenshot_path = await self._capture_screenshot(step_num)
                return ActionResult(
                    success=True,
                    tool=tool_name,
                    message=extracted,
                    observed_state=observation,
                    screenshot_path=screenshot_path,
                )

            if action.tool == ToolName.scroll:
                direction = (action.value or "down").strip().lower()
                key = _SCROLL_KEY_MAP.get(direction)
                if key is None:
                    raise ValueError(
                        f"Unsupported scroll direction {direction!r}; use up, down, top, or bottom."
                    )
                await page.keyboard.press(key)
                observation = await inspect(page)
                screenshot_path = await self._capture_screenshot(step_num)
                return ActionResult(
                    success=True,
                    tool=tool_name,
                    message=f"Scrolled {direction} on {observation.url}",
                    observed_state=observation,
                    screenshot_path=screenshot_path,
                )

            if action.tool == ToolName.go_back:
                await page.go_back(
                    wait_until="domcontentloaded",
                    timeout=self._action_timeout_ms,
                )
                await self._wait_for_settle(page)
                observation = await inspect(page)
                screenshot_path = await self._capture_screenshot(step_num)
                return ActionResult(
                    success=True,
                    tool=tool_name,
                    message=f"Went back to {observation.url}",
                    observed_state=observation,
                    screenshot_path=screenshot_path,
                )

            if action.tool == ToolName.take_screenshot:
                screenshot_path = await self._capture_screenshot(step_num)
                observation = await inspect(page)
                if screenshot_path is None:
                    raise RuntimeError("Failed to capture screenshot.")
                return ActionResult(
                    success=True,
                    tool=tool_name,
                    message=f"Saved screenshot to {screenshot_path}",
                    observed_state=observation,
                    screenshot_path=screenshot_path,
                )

            if action.tool == ToolName.finish_task:
                observation = await inspect(page)
                screenshot_path = await self._capture_screenshot(step_num)
                return ActionResult(
                    success=True,
                    tool=tool_name,
                    message=action.value or action.expected_result or "Task finished.",
                    observed_state=observation,
                    screenshot_path=screenshot_path,
                )

            raise ValueError(f"Unsupported tool: {action.tool!r}")

        except (
            _AmbiguousTargetError,
            _MissingTargetError,
            _DisabledTargetError,
            URLSecurityError,
            ValueError,
            PlaywrightError,
            RuntimeError,
        ) as exc:
            observation_on_err: PageObservation | None = None
            if self._manager.is_started:
                with contextlib.suppress(Exception):
                    observation_on_err = await inspect(self._manager.page)
            screenshot_path = await self._capture_screenshot(step_num)
            return ActionResult(
                success=False,
                tool=tool_name,
                message=f"Action '{tool_name}' failed.",
                error=str(exc),
                observed_state=observation_on_err,
                screenshot_path=screenshot_path,
            )

    async def close(self) -> None:
        """Close the managed BrowserManager and browser session."""
        await self._manager.close()

    async def __aenter__(self) -> BrowserExecutor:
        await self._ensure_page()
        return self

    async def __aexit__(self, *args: object) -> None:
        await self.close()
