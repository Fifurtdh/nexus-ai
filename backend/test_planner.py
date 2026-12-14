"""Live smoke test script for Planner.next_action."""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.agent.planner import Planner  # noqa: E402
from app.agent.schemas import (  # noqa: E402
    ActionResult,
    PageElement,
    PageObservation,
    ToolName,
)
from app.ai.gemini_client import GeminiClientError  # noqa: E402


async def main() -> int:
    """Test Planner.next_action for searching and approval-gated add-to-cart."""
    search_observation = PageObservation(
        url="https://shop.example.com",
        title="Example Shop",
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
        ],
        visible_text="Welcome to Example Shop. Search products using the search bar.",
    )

    cart_observation = PageObservation(
        url="https://shop.example.com/search?q=laptops",
        title="Search Results: laptops - Example Shop",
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
                role="link",
                name="ProWork 16 Laptop",
                text="ProWork 16 Laptop - $1299",
            ),
        ],
        visible_text=(
            "Search results for 'laptops': "
            "1. AeroBook 14 Laptop - $899 [Add to cart]. "
            "2. ProWork 16 Laptop - $1299."
        ),
    )

    history = [
        ActionResult(
            success=True,
            tool=ToolName.type_text.value,
            message="Typed 'laptops' into Search products textbox",
        ),
        ActionResult(
            success=True,
            tool=ToolName.click.value,
            message="Clicked Search button",
        ),
    ]

    try:
        async with Planner() as planner:
            print("=== Test 1: search for laptops ===")
            search_action = await planner.next_action(
                instruction="search for laptops",
                observation=search_observation,
                history=[],
            )
            print(search_action.model_dump_json(indent=2))

            print("\n=== Test 2: add the first laptop to cart ===")
            cart_action = await planner.next_action(
                instruction="add the first laptop to cart",
                observation=cart_observation,
                history=history,
            )
            print(cart_action.model_dump_json(indent=2))

            assert cart_action.requires_approval is True, (
                f"Expected requires_approval=True for add to cart, got {cart_action.requires_approval}"
            )
            print("\nConfirmed: requires_approval is True for add-to-cart action.")
            return 0
    except (GeminiClientError, AssertionError, ValueError) as exc:
        print(f"Planner test failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
