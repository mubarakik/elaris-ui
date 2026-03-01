/**
 * Elaris UI — Button Component
 *
 * A versatile button component supporting multiple variants, icons,
 * and state management (interaction and disabled states).
 */

import { resolveElement, deepMerge } from '../../core/utils.js';
import { renderButton, type ButtonOptions } from './button.renderer.js';

const DEFAULTS: ButtonOptions = {
    text: 'Button',
    type: 'primary',
    size: 'medium',
    disabled: false,
};

export class Button {
    private _container: HTMLElement;
    private _options: ButtonOptions;

    constructor(selector: string | HTMLElement, options: Partial<ButtonOptions> = {}) {
        this._container = resolveElement(selector);
        this._options = deepMerge({ ...DEFAULTS }, options) as ButtonOptions;
        this._render();
    }

    /** Update button options at runtime. */
    option(key: string, value?: any): any {
        if (value === undefined) {
            return (this._options as any)[key];
        }

        (this._options as any)[key] = value;
        this._render();
    }

    private _render(): void {
        renderButton(this._container, this._options);
    }
}
