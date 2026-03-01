/**
 * Elaris UI — Button Renderer
 *
 * Responsbile for DOM creation and styling of the Button component.
 */

import { createElement } from '../../core/utils.js';

export type ButtonType = 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost' | 'text-primary';
export type ButtonSize = 'small' | 'medium' | 'large';

export type ButtonStylingMode = 'contained' | 'outlined' | 'text';

export interface ButtonOptions {
    text?: string;
    type?: ButtonType;
    size?: ButtonSize;
    stylingMode?: ButtonStylingMode;
    icon?: string;
    showText?: boolean;
    hint?: string;
    disabled?: boolean;
    onClick?: (event: MouseEvent) => void;
}

export function renderButton(container: HTMLElement, options: ButtonOptions): void {
    // Clear container
    container.innerHTML = '';

    const {
        text,
        type = 'primary',
        size = 'medium',
        stylingMode = 'contained',
        icon,
        showText = true,
        hint,
        disabled,
        onClick
    } = options;

    const isIconOnly = !!(icon && (!text || showText === false));
    const btnClass = `elaris-btn elaris-btn--${type} elaris-btn--${stylingMode} elaris-btn--${size}${disabled ? ' elaris-btn--disabled' : ''}${isIconOnly ? ' elaris-btn--icon-only' : ''}`;
    const btn = createElement('button', btnClass) as HTMLButtonElement;

    if (disabled) {
        btn.disabled = true;
    }

    if (hint) {
        btn.title = hint;
    }

    // Add icon if present
    if (icon) {
        const iconElement = createElement('i', icon);
        btn.appendChild(iconElement);
    }

    // Add text if present and showText is true
    if (text && showText !== false) {
        const textSpan = createElement('span', 'elaris-btn__text');
        textSpan.textContent = text;
        btn.appendChild(textSpan);
    }

    // Attach click handler
    if (onClick && !disabled) {
        btn.addEventListener('click', onClick);
    }

    container.appendChild(btn);
}
