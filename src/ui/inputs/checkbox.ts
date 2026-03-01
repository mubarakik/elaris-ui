/**
 * Elaris UI — CheckBox Component
 */

import { createElement, resolveElement, deepMerge } from '../../core/utils.js';

export interface CheckBoxOptions {
    value?: boolean;
    indeterminate?: boolean;
    text?: string;
    disabled?: boolean;
    onValueChanged?: (e: { value: boolean; event: Event }) => void;
}

const DEFAULTS: CheckBoxOptions = {
    value: false,
    indeterminate: false,
    text: '',
    disabled: false,
};

export class CheckBox {
    private _container: HTMLElement;
    private _options: CheckBoxOptions;
    private _inputEl: HTMLInputElement | null = null;

    constructor(selector: string | HTMLElement, options: Partial<CheckBoxOptions> = {}) {
        this._container = resolveElement(selector);
        this._options = deepMerge({ ...DEFAULTS }, options) as CheckBoxOptions;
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
        this._options.indeterminate = false; // Clear indeterminate when value changes
        if (this._inputEl) {
            this._inputEl.checked = val;
            this._inputEl.indeterminate = false;
        }
        return val;
    }

    /** Get or set the indeterminate state. */
    indeterminate(val?: boolean): boolean | undefined {
        if (val === undefined) {
            return this._options.indeterminate;
        }
        this._options.indeterminate = val;
        if (this._inputEl) {
            this._inputEl.indeterminate = val;
        }
        return val;
    }

    private _render(): void {
        this._container.innerHTML = '';

        const label = createElement('label', 'elaris-checkbox-container');

        const input = createElement('input', 'elaris-checkbox') as HTMLInputElement;
        input.type = 'checkbox';
        input.checked = this._options.value || false;
        input.indeterminate = this._options.indeterminate || false;
        input.disabled = this._options.disabled || false;

        input.addEventListener('change', (e) => {
            this._options.value = input.checked;
            this._options.indeterminate = false; // Interaction clears indeterminate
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
