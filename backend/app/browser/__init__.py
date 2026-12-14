"""Playwright browser management, DOM inspection, and action execution."""

from .actions import BrowserExecutor
from .dom_inspector import IndexedPageElement, inspect
from .manager import BrowserManager, URLSecurityError, validate_url

__all__ = [
    "BrowserExecutor",
    "BrowserManager",
    "IndexedPageElement",
    "URLSecurityError",
    "inspect",
    "validate_url",
]
