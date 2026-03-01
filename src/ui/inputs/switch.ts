/**
 * Elaris UI — Switch Component (Toggle)
 */

import { createElement, resolveElement, deepMerge } from '../../core/utils.js';

export interface SwitchOptions {
    value?: boolean;
    text?: string;
    disabled?: boolean;
    onValueChanged?: (e: { value: boolean; event: Event }) => void;
}

const DEFAULTS: SwitchOptions = {
    value: false,
    text: '',
    disabled: false,
};

export class Switch {
    private _container: HTMLElement;
    private _options: SwitchOptions;
    private _inputEl: HTMLInputElement | null = null;

    constructor(selector: string | HTMLElement, options: Partial<SwitchOptions> = {}) {
        this._container = resolveElement(selector);
        this._options = deepMerge({ ...DEFAULTS }, options) as SwitchOptions;
        this._render();
    }

    /** Update options at runtime. */
    option(key: string, value?: any): any {
        if (value === undefined) {
            return (this._options as any)[key];
        }

        (this._options as any)[key] = value;
        this._render();
        return value;
    }

    /** Get or set the current value. */
    value(val?: boolean): boolean | undefined {
        if (val === undefined) {
            return this._options.value;
        }
        this._options.value = val;
        if (this._inputEl) {
            this._inputEl.checked = val;
        }
        return val;
    }

    private _render(): void {
        this._container.innerHTML = '';

        const label = createElement('label', 'elaris-switch-container');

        const input = createElement('input', 'elaris-switch') as HTMLInputElement;
        input.type = 'checkbox';
        input.checked = this._options.value || false;
        input.disabled = this._options.disabled || false;

        input.addEventListener('change', (e) => {
            this._options.value = input.checked;
            this._options.onValueChanged?.({ value: input.checked, event: e });
        });

        this._inputEl = input;
        label.appendChild(input);

        if (this._options.text) {
            const span = createElement('span');
            span.textContent = this._options.text;
            label.appendChild(span);
        }

        this._container.appendChild(label);
    }
}
