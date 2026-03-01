import { createElement, resolveElement, deepMerge } from '../../core/utils.js';
import { Button } from '../button/button.js';
import { ButtonOptions } from '../button/button.renderer.js';

export interface TextBoxOptions {
    value?: string | number;
    mode?: 'text' | 'password' | 'number';
    placeholder?: string;
    label?: string;
    iconLeading?: string;
    iconTrailing?: string;
    disabled?: boolean;
    readOnly?: boolean;
    errorText?: string;
    width?: string | number;
    size?: 'small' | 'medium';
    buttons?: (ButtonOptions & { location?: 'left' | 'right' })[];
    onValueChanged?: (e: { value: string | number; event: Event }) => void;
    onInput?: (e: { value: string | number; event: Event }) => void;
    onFocus?: (e: { event: FocusEvent }) => void;
    onBlur?: (e: { event: FocusEvent }) => void;
}

const DEFAULTS: TextBoxOptions = {
    value: '',
    mode: 'text',
    placeholder: '',
    disabled: false,
    readOnly: false,
    size: 'medium',
};

export class TextBox {
    private _container: HTMLElement;
    private _options: TextBoxOptions;
    private _inputEl: HTMLInputElement | null = null;

    constructor(selector: string | HTMLElement, options: Partial<TextBoxOptions> = {}) {
        this._container = resolveElement(selector);
        this._options = deepMerge({ ...DEFAULTS }, options) as TextBoxOptions;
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
    value(val?: string | number): string | number | undefined {
        if (val === undefined) {
            return this._options.value;
        }
        this._options.value = val;
        if (this._inputEl) {
            this._inputEl.value = String(val);
        }
        return val;
    }

    /** Focus the input. */
    focus(): void {
        this._inputEl?.focus();
    }

    private _render(): void {
        this._container.innerHTML = '';

        const wrapper = createElement('div', 'elaris-input-wrapper');
        if (this._options.errorText) {
            wrapper.classList.add('elaris-input-wrapper--error');
        }
        if (this._options.width) {
            wrapper.style.width = typeof this._options.width === 'number' ? `${this._options.width}px` : this._options.width;
        }

        // Label
        if (this._options.label) {
            const label = createElement('label', 'elaris-label');
            label.textContent = this._options.label;
            wrapper.appendChild(label);
        }

        // TextBox Container
        const tbContainer = createElement('div', 'elaris-textbox');
        if (this._options.size === 'small') tbContainer.classList.add('elaris-textbox--small');
        if (this._options.iconLeading) tbContainer.classList.add('elaris-textbox--icon-leading');
        if (this._options.iconTrailing) tbContainer.classList.add('elaris-textbox--icon-trailing');
        if (this._options.buttons && this._options.buttons.length > 0) {
            tbContainer.classList.add('elaris-textbox--with-buttons');
        }

        // Left Buttons
        const leftButtons = (this._options.buttons || []).filter(b => b.location === 'left');
        leftButtons.forEach(btnOptions => {
            const btnWrapper = createElement('div', 'elaris-textbox__btn-wrapper');
            new Button(btnWrapper, { ...btnOptions, size: btnOptions.size || this._options.size });
            tbContainer.appendChild(btnWrapper);
        });

        // Input element
        const input = createElement('input', 'elaris-textbox__input') as HTMLInputElement;
        input.type = this._options.mode === 'password' ? 'password' : 'text';
        if (this._options.mode === 'number') input.type = 'number';

        input.value = String(this._options.value || '');
        input.placeholder = this._options.placeholder || '';
        input.disabled = this._options.disabled || false;
        input.readOnly = this._options.readOnly || false;

        // Events
        input.addEventListener('input', (e) => {
            const val = this._options.mode === 'number' ? parseFloat(input.value) : input.value;
            this._options.value = val;
            this._options.onInput?.({ value: val, event: e });
        });

        input.addEventListener('change', (e) => {
            const val = this._options.mode === 'number' ? parseFloat(input.value) : input.value;
            this._options.onValueChanged?.({ value: val, event: e });
        });

        input.addEventListener('focus', (e) => this._options.onFocus?.({ event: e }));
        input.addEventListener('blur', (e) => this._options.onBlur?.({ event: e }));

        this._inputEl = input;
        tbContainer.appendChild(input);

        // Leading Icon
        if (this._options.iconLeading) {
            const icon = createElement('i', `elaris-textbox__icon elaris-textbox__icon--leading ${this._options.iconLeading}`);
            tbContainer.appendChild(icon);
        }

        // Trailing Icon
        if (this._options.iconTrailing) {
            const icon = createElement('i', `elaris-textbox__icon elaris-textbox__icon--trailing ${this._options.iconTrailing}`);
            tbContainer.appendChild(icon);
        }

        // Right Buttons
        const rightButtons = (this._options.buttons || []).filter(b => b.location !== 'left');
        rightButtons.forEach(btnOptions => {
            const btnWrapper = createElement('div', 'elaris-textbox__btn-wrapper');
            new Button(btnWrapper, { ...btnOptions, size: btnOptions.size || this._options.size });
            tbContainer.appendChild(btnWrapper);
        });

        wrapper.appendChild(tbContainer);

        // Error message
        if (this._options.errorText) {
            const error = createElement('div', 'elaris-input-error-msg');
            error.textContent = this._options.errorText;
            wrapper.appendChild(error);
        }

        this._container.appendChild(wrapper);
    }
}
