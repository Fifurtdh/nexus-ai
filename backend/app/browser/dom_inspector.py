"""DOM inspection helpers converting a Playwright Page into PageObservation."""

from __future__ import annotations

from playwright.async_api import Error as PlaywrightError, Page

from ..agent.schemas import PageElement, PageObservation

MAX_INSPECTED_ELEMENTS = 150
MAX_VISIBLE_TEXT_CHARS = 6000

# Static, read-only/tagging inspection script; never executes dynamic or AI-supplied JS.
_INSPECT_DOM_SCRIPT = """
({ maxElements, maxTextChars }) => {
    for (const prev of document.querySelectorAll('[data-nexus-idx]')) {
        prev.removeAttribute('data-nexus-idx');
    }

    const selector = [
        'button',
        'a[href]',
        'input:not([type="hidden"])',
        'textarea',
        'select',
        '[role="button"]',
        '[role="link"]',
        '[role="textbox"]',
        '[role="searchbox"]',
        '[role="checkbox"]',
        '[role="radio"]',
        '[role="switch"]',
        '[role="combobox"]',
        '[role="listbox"]',
    ].join(', ');

    const normalize = (value) => {
        if (!value) return null;
        const cleaned = String(value).replace(/\\s+/g, ' ').trim();
        return cleaned.length > 0 ? cleaned : null;
    };

    const isVisible = (el) => {
        if (!el || !el.isConnected) return false;
        if (el.closest('[hidden], [aria-hidden="true"]')) return false;
        const style = window.getComputedStyle(el);
        if (!style) return false;
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        if (parseFloat(style.opacity || '1') <= 0) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    };

    const inferRole = (el) => {
        const explicitRole = normalize(el.getAttribute('role'));
        if (explicitRole) return explicitRole.toLowerCase();

        const tag = el.tagName.toLowerCase();
        if (tag === 'a') return 'link';
        if (tag === 'button') return 'button';
        if (tag === 'textarea') return 'textbox';
        if (tag === 'select') {
            return el.multiple || el.size > 1 ? 'listbox' : 'combobox';
        }
        if (tag === 'input') {
            const type = (el.getAttribute('type') || 'text').toLowerCase();
            if (type === 'submit' || type === 'button' || type === 'reset') return 'button';
            if (type === 'search') return 'searchbox';
            if (type === 'checkbox') return 'checkbox';
            if (type === 'radio') return 'radio';
            return 'textbox';
        }
        return tag;
    };

    const getLabelledByText = (el) => {
        const ids = normalize(el.getAttribute('aria-labelledby'));
        if (!ids) return null;
        const parts = ids
            .split(/\\s+/)
            .map((id) => document.getElementById(id))
            .filter(Boolean)
            .map((refEl) => normalize(refEl.innerText || refEl.textContent))
            .filter(Boolean);
        return parts.length > 0 ? parts.join(' ') : null;
    };

    const getAssociatedLabel = (el) => {
        if (el.labels && el.labels.length > 0) {
            const labelParts = Array.from(el.labels)
                .map((lbl) => normalize(lbl.innerText || lbl.textContent))
                .filter(Boolean);
            if (labelParts.length > 0) return labelParts.join(' ');
        }
        const wrappingLabel = el.closest('label');
        if (wrappingLabel) {
            return normalize(wrappingLabel.innerText || wrappingLabel.textContent);
        }
        return null;
    };

    const inferAccessibleName = (el, role) => {
        const ariaLabel = normalize(el.getAttribute('aria-label'));
        if (ariaLabel) return ariaLabel;

        const labelledBy = getLabelledByText(el);
        if (labelledBy) return labelledBy;

        const tag = el.tagName.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') {
            const assocLabel = getAssociatedLabel(el);
            if (assocLabel) return assocLabel;
            const type = (el.getAttribute('type') || 'text').toLowerCase();
            if (tag === 'input' && (type === 'submit' || type === 'button' || type === 'reset')) {
                const btnVal = normalize(el.value);
                if (btnVal) return btnVal;
            }
        }

        if (role === 'button' || role === 'link') {
            const textName = normalize(el.innerText || el.textContent);
            if (textName) return textName.slice(0, 200);
            const imgAlt = el.querySelector('img[alt]');
            if (imgAlt) {
                const alt = normalize(imgAlt.getAttribute('alt'));
                if (alt) return alt;
            }
        }

        const titleAttr = normalize(el.getAttribute('title'));
        if (titleAttr) return titleAttr;

        return null;
    };

    const inferText = (el, role) => {
        const tag = el.tagName.toLowerCase();
        if (tag === 'input' || tag === 'textarea') {
            const type = (el.getAttribute('type') || 'text').toLowerCase();
            if (type === 'submit' || type === 'button' || type === 'reset') {
                return normalize(el.value);
            }
            return null;
        }
        if (tag === 'select') {
            const selected = el.selectedOptions && el.selectedOptions.length > 0
                ? el.selectedOptions[0]
                : null;
            return selected ? normalize(selected.textContent) : null;
        }
        if (role === 'button' || role === 'link' || role === 'textbox' || role === 'combobox') {
            const raw = normalize(el.innerText || el.textContent);
            return raw ? raw.slice(0, 200) : null;
        }
        return normalize(el.innerText || el.textContent)?.slice(0, 200) || null;
    };

    const collected = [];
    const candidates = document.querySelectorAll(selector);
    for (const el of candidates) {
        if (collected.length >= maxElements) break;
        if (!isVisible(el)) continue;

        const role = inferRole(el);
        const name = inferAccessibleName(el, role);
        const placeholder = normalize(el.getAttribute('placeholder'));
        const text = inferText(el, role);
        const index = `e${collected.length + 1}`;
        el.setAttribute('data-nexus-idx', index);
        const context = el.closest('article, tr, [role="row"], [role="listitem"], li, [class*="card" i]')
            || el.parentElement;
        const nearbyText = context
            ? normalize(context.innerText || context.textContent)?.slice(0, 100) || null
            : null;

        collected.push({
            index,
            role,
            name,
            text,
            placeholder,
            nearby_text: nearbyText,
        });
    }

    const rawBodyText = document.body ? (document.body.innerText || '') : '';
    const visibleText = rawBodyText.trim().slice(0, maxTextChars);

    return {
        url: window.location.href || '',
        title: document.title || '',
        elements: collected,
        visible_text: visibleText,
    };
}
"""


class IndexedPageElement(PageElement):
    """PageElement carrying a short inspection index (e.g., 'e1') for disambiguation."""

    index: str | None = None


async def inspect(page: Page) -> PageObservation:
    """Inspect a Playwright Page and return a grounded PageObservation."""
    payload: dict[str, object] | None = None
    for attempt in range(2):
        try:
            payload = await page.evaluate(
                _INSPECT_DOM_SCRIPT,
                {
                    "maxElements": MAX_INSPECTED_ELEMENTS,
                    "maxTextChars": MAX_VISIBLE_TEXT_CHARS,
                },
            )
            break
        except PlaywrightError as exc:
            if attempt == 0 and "Execution context was destroyed" in str(exc):
                await page.wait_for_load_state("domcontentloaded", timeout=5000)
                continue
            raise

    assert payload is not None
    raw_elements = payload.get("elements") or []
    elements: list[PageElement] = [
        IndexedPageElement(
            index=item.get("index"),
            role=item.get("role"),
            name=item.get("name"),
            text=item.get("text"),
            placeholder=item.get("placeholder"),
            nearby_text=item.get("nearby_text"),
        )
        for item in raw_elements
        if isinstance(item, dict)
    ]

    return PageObservation(
        url=str(payload.get("url") or page.url or ""),
        title=str(payload.get("title") or ""),
        elements=elements,
        visible_text=str(payload.get("visible_text") or "")[:MAX_VISIBLE_TEXT_CHARS],
    )
