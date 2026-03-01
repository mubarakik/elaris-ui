/**
 * Elaris UI — Internal Utilities
 *
 * Shared helper functions used across all components. These are NOT exposed
 * on the public `Elaris` namespace — they are internal implementation details.
 *
 * Design principle: keep utilities pure and focused. Each function does one
 * thing, takes explicit arguments, and returns a value (no hidden state).
 */

/**
 * Create a DOM element with optional class name and attributes.
 *
 * @param tag       - HTML tag name (e.g., 'div', 'table')
 * @param className - CSS class(es) to assign
 * @param attrs     - Key-value pairs of HTML attributes
 */
export function createElement<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className?: string,
    attrs?: Record<string, string>
): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);

    if (className) {
        el.className = className;
    }

    if (attrs) {
        for (const key in attrs) {
            if (Object.prototype.hasOwnProperty.call(attrs, key)) {
                el.setAttribute(key, attrs[key]);
            }
        }
    }

    return el;
}

/**
 * Deep-merge a source object into a target object. Arrays are replaced, not
 * concatenated, to match typical options-merge semantics.
 *
 * @param target - Base object (mutated in place)
 * @param source - Overrides to apply
 * @returns The mutated target
 */
export function deepMerge<T extends Record<string, unknown>>(target: T, source: Partial<T>): T {
    for (const key in source) {
        if (!Object.prototype.hasOwnProperty.call(source, key)) continue;

        const srcVal = source[key];
        const tgtVal = target[key];

        if (
            srcVal &&
            typeof srcVal === 'object' &&
            !Array.isArray(srcVal) &&
            tgtVal &&
            typeof tgtVal === 'object' &&
            !Array.isArray(tgtVal)
        ) {
            deepMerge(
                tgtVal as Record<string, unknown>,
                srcVal as Record<string, unknown>
            );
        } else {
            (target as Record<string, unknown>)[key] = srcVal;
        }
    }

    return target;
}

/**
 * Resolve a container element from a CSS selector string or DOM element.
 *
 * @param selector - CSS selector string or HTMLElement reference
 * @throws If the selector doesn't match any element
 */
export function resolveElement(selector: string | HTMLElement): HTMLElement {
    if (typeof selector === 'string') {
        const el = document.querySelector<HTMLElement>(selector);
        if (!el) {
            throw new Error(`[Elaris] No element found for selector: "${selector}"`);
        }
        return el;
    }

    if (selector instanceof HTMLElement) {
        return selector;
    }

    throw new Error('[Elaris] Invalid selector: expected a CSS selector string or HTMLElement.');
}
