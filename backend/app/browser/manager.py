"""Playwright Chromium lifecycle management and URL/SSRF safety validation."""

from __future__ import annotations

import asyncio
import contextlib
import ipaddress
import socket
from collections.abc import Iterable
from urllib.parse import urlparse

from playwright.async_api import (
    Browser,
    BrowserContext,
    Error as PlaywrightError,
    Page,
    Playwright,
    Response,
    Route,
    async_playwright,
)

_ALLOWED_SCHEMES = frozenset({"http", "https"})
_DEFAULT_LOCALHOST_HOSTS = frozenset({"localhost", "127.0.0.1", "::1"})


class URLSecurityError(ValueError):
    """Raised when a target URL violates scheme or private-network safety rules."""


def _is_host_allowlisted(hostname: str, allowed_domains: frozenset[str]) -> bool:
    """Check whether hostname matches an explicit allowlisted domain or localhost."""
    host = hostname.lower().rstrip(".")
    if host in allowed_domains or host in _DEFAULT_LOCALHOST_HOSTS:
        return True
    if host.endswith(".localhost"):
        return True
    return any(
        host == domain or host.endswith(f".{domain}")
        for domain in allowed_domains
        if domain not in _DEFAULT_LOCALHOST_HOSTS
    )


def _is_disallowed_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    """Return True if an IP address is private, link-local, reserved, or non-public."""
    if ip_obj.is_loopback:
        return False
    return (
        ip_obj.is_private
        or ip_obj.is_link_local
        or ip_obj.is_reserved
        or ip_obj.is_multicast
        or ip_obj.is_unspecified
        or not ip_obj.is_global
    )


def _validate_resolved_ips(
    hostname: str,
    port: int,
    allowed_domains: frozenset[str],
) -> None:
    """Resolve hostname when DNS is reachable and reject non-allowlisted private/loopback IPs."""
    if _is_host_allowlisted(hostname, allowed_domains):
        return

    try:
        addr_info = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except socket.gaierror:
        # Offline/mocked environments may not have DNS; Playwright will still fail if unreachable.
        return

    for entry in addr_info:
        raw_ip = entry[4][0].split("%")[0]
        try:
            ip_obj = ipaddress.ip_address(raw_ip)
        except ValueError:
            continue
        if ip_obj.is_loopback or _is_disallowed_ip(ip_obj):
            raise URLSecurityError(
                f"Blocked navigation to '{hostname}': resolves to private/internal IP {raw_ip}."
            )


def validate_url(
    url: str,
    *,
    allowed_domains: Iterable[str] | None = None,
    resolve_dns: bool = True,
) -> str:
    """Validate that a URL is http/https and does not target private or disallowed hosts."""
    if not url or not isinstance(url, str) or not url.strip():
        raise URLSecurityError("URL must be a non-empty string.")

    cleaned = url.strip()
    parsed = urlparse(cleaned)
    scheme = parsed.scheme.lower()
    if scheme not in _ALLOWED_SCHEMES:
        raise URLSecurityError(
            f"Blocked URL scheme '{scheme or 'none'}': only http and https URLs are allowed."
        )

    hostname = parsed.hostname
    if not hostname:
        raise URLSecurityError(f"Invalid URL '{cleaned}': missing hostname.")

    normalized_allowlist = frozenset(
        domain.strip().lower().lstrip(".")
        for domain in (allowed_domains or ())
        if domain and domain.strip()
    )

    if _is_host_allowlisted(hostname, normalized_allowlist):
        return cleaned

    try:
        ip_obj = ipaddress.ip_address(hostname)
    except ValueError:
        ip_obj = None

    if ip_obj is not None:
        if ip_obj.is_loopback:
            return cleaned
        if _is_disallowed_ip(ip_obj):
            raise URLSecurityError(
                f"Blocked navigation to private/internal IP address '{hostname}'."
            )
        return cleaned

    if resolve_dns:
        port = parsed.port or (443 if scheme == "https" else 80)
        _validate_resolved_ips(hostname, port, normalized_allowlist)

    return cleaned


async def validate_url_async(
    url: str,
    *,
    allowed_domains: Iterable[str] | None = None,
) -> str:
    """Async wrapper for validate_url so DNS resolution does not block the event loop."""
    return await asyncio.to_thread(
        validate_url,
        url,
        allowed_domains=allowed_domains,
        resolve_dns=True,
    )


class BrowserManager:
    """Manages an async Playwright Chromium browser instance with URL safety checks."""

    def __init__(
        self,
        *,
        headless: bool = False,
        allowed_domains: Iterable[str] | None = None,
        navigation_timeout_ms: int = 30000,
    ) -> None:
        self._headless = headless
        self._allowed_domains = tuple(allowed_domains or ())
        self._navigation_timeout_ms = navigation_timeout_ms

        self._playwright: Playwright | None = None
        self._browser: Browser | None = None
        self._context: BrowserContext | None = None
        self._page: Page | None = None

    @property
    def page(self) -> Page:
        """Return the active Playwright Page, raising if start() has not been called."""
        if self._page is None:
            raise RuntimeError("BrowserManager is not started. Call await start() first.")
        return self._page

    @property
    def is_started(self) -> bool:
        """Return True if a browser page is currently active."""
        return self._page is not None and not self._page.is_closed()

    async def _handle_navigation_route(self, route: Route) -> None:
        """Block top-level navigation redirects to disallowed schemes or private IPs."""
        request = route.request
        if not request.is_navigation_request():
            with contextlib.suppress(PlaywrightError):
                await route.continue_()
            return

        try:
            await validate_url_async(request.url, allowed_domains=self._allowed_domains)
        except URLSecurityError:
            with contextlib.suppress(PlaywrightError):
                await route.abort("blockedbyclient")
            return

        with contextlib.suppress(PlaywrightError):
            await route.continue_()

    async def start(self) -> Page:
        """Launch Playwright Chromium and open a configured page."""
        if self.is_started:
            return self.page

        self._playwright = await async_playwright().start()
        self._browser = await self._playwright.chromium.launch(headless=self._headless)
        self._context = await self._browser.new_context()
        self._page = await self._context.new_page()
        self._page.set_default_timeout(self._navigation_timeout_ms)
        self._page.set_default_navigation_timeout(self._navigation_timeout_ms)
        await self._page.route("**/*", self._handle_navigation_route)
        return self._page

    async def goto(self, url: str) -> Response | None:
        """Validate URL safety and navigate the active page."""
        validated = await validate_url_async(url, allowed_domains=self._allowed_domains)
        page = self.page
        response = await page.goto(
            validated,
            wait_until="domcontentloaded",
            timeout=self._navigation_timeout_ms,
        )
        # Re-check final URL after any client-side/server redirects.
        if page.url and page.url != "about:blank":
            await validate_url_async(page.url, allowed_domains=self._allowed_domains)
        return response

    async def close(self) -> None:
        """Close the Playwright page, context, browser, and runtime cleanly."""
        context = self._context
        browser = self._browser
        playwright = self._playwright

        self._page = None
        self._context = None
        self._browser = None
        self._playwright = None

        if context is not None:
            with contextlib.suppress(Exception):
                await context.close()
        if browser is not None:
            with contextlib.suppress(Exception):
                await browser.close()
        if playwright is not None:
            with contextlib.suppress(Exception):
                await playwright.stop()

    async def __aenter__(self) -> BrowserManager:
        await self.start()
        return self

    async def __aexit__(self, *args: object) -> None:
        await self.close()
