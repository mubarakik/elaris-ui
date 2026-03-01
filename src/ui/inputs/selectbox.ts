/**
 * Elaris UI — SelectBox Component (Dropdown)
 */

import { createElement, resolveElement, deepMerge } from '../../core/utils.js';

export interface SelectBoxOptions {
    value?: any;
    dataSource?: any[];
    displayExpr?: string;
    valueExpr?: string;
    placeholder?: string;
    label?: string;
    searchEnabled?: boolean;
    disabled?: boolean;
    onValueChanged?: (e: { value: any; previousValue: any; event: Event | null }) => void;
}

const DEFAULTS: SelectBoxOptions = {
    dataSource: [],
    placeholder: 'Select...',
    searchEnabled: false,
    disabled: false,
};

export class SelectBox {
    private _container: HTMLElement;
    private _options: SelectBoxOptions;
    private _hostEl: HTMLElement | null = null;
    private _displayEl: HTMLElement | null = null;
    private _dropdownEl: HTMLElement | null = null;
    private _isOpen: boolean = false;
    private _searchQuery: string = '';

    constructor(selector: string | HTMLElement, options: Partial<SelectBoxOptions> = {}) {
        this._container = resolveElement(selector);
        this._options = deepMerge({ ...DEFAULTS }, options) as SelectBoxOptions;
        this._render();
    }

    /** Update options at runtime. */
    option(key: string, value?: any): any {
        if (value === undefined) {
            return (this._options as any)[key];
        }

        (this._options as any)[key] = value;
        this._render();
    }

    /** Get or set the current value. */
    value(val?: any): any {
        if (val === undefined) {
            return this._options.value;
        }
        const previousValue = this._options.value;
        this._options.value = val;
        this._updateDisplay();
        this._options.onValueChanged?.({ value: val, previousValue, event: null });
    }

    private _render(): void {
        this._container.innerHTML = '';

        const wrapper = createElement('div', 'elaris-input-wrapper');

        // Label
        if (this._options.label) {
            const label = createElement('label', 'elaris-label');
            label.textContent = this._options.label;
            wrapper.appendChild(label);
        }

        const host = createElement('div', 'elaris-selectbox');
        if (this._options.disabled) host.classList.add('elaris-selectbox--disabled');

        const display = createElement('div', 'elaris-selectbox__display');
        display.tabIndex = this._options.disabled ? -1 : 0;

        const text = createElement('span');
        display.appendChild(text);

        const arrow = createElement('i', 'elaris-selectbox__arrow ri-arrow-down-s-line');
        display.appendChild(arrow);

        display.addEventListener('click', () => {
            if (!this._options.disabled) this._toggle();
        });

        this._displayEl = text;
        this._hostEl = host;

        host.appendChild(display);

        // Dropdown
        const dropdown = createElement('div', 'elaris-selectbox__dropdown');
        this._dropdownEl = dropdown;

        // Search
        if (this._options.searchEnabled) {
            const searchContainer = createElement('div', 'elaris-selectbox__search');
            const searchInput = createElement('input', 'elaris-selectbox__search-input') as HTMLInputElement;
            searchInput.placeholder = 'Search...';
            searchInput.addEventListener('input', () => {
                this._searchQuery = searchInput.value.toLowerCase();
                this._renderList();
            });
            searchContainer.appendChild(searchInput);
            dropdown.appendChild(searchContainer);
        }

        const list = createElement('ul', 'elaris-selectbox__list');
        dropdown.appendChild(list);
        host.appendChild(dropdown);

        wrapper.appendChild(host);
        this._container.appendChild(wrapper);

        this._updateDisplay();
        this._renderList();

        // Close on outside click
        window.addEventListener('click', (e) => {
            if (this._isOpen && !this._container.contains(e.target as Node)) {
                this._close();
            }
        });
    }

    private _toggle(): void {
        if (this._isOpen) this._close();
        else this._open();
    }

    private _open(): void {
        this._isOpen = true;
        this._hostEl?.classList.add('elaris-selectbox--open');
        if (this._options.searchEnabled) {
            const input = this._dropdownEl?.querySelector('input');
            setTimeout(() => input?.focus(), 50);
        }
    }

    private _close(): void {
        this._isOpen = false;
        this._hostEl?.classList.remove('elaris-selectbox--open');
    }

    private _renderList(): void {
        const list = this._dropdownEl?.querySelector('.elaris-selectbox__list');
        if (!list) return;
        list.innerHTML = '';

        const filteredItems = this._options.dataSource?.filter(item => {
            if (!this._searchQuery) return true;
            const display = this._getItemDisplay(item).toLowerCase();
            return display.includes(this._searchQuery);
        });

        filteredItems?.forEach(item => {
            const li = createElement('li', 'elaris-selectbox__item');
            const itemValue = this._getItemValue(item);
            if (itemValue === this._options.value) {
                li.classList.add('elaris-selectbox__item--selected');
            }

            li.textContent = this._getItemDisplay(item);
            li.addEventListener('click', (e) => {
                const previousValue = this._options.value;
                this._options.value = itemValue;
                this._updateDisplay();
                this._close();
                this._options.onValueChanged?.({ value: itemValue, previousValue, event: e });
            });
            list.appendChild(li);
        });

        if (filteredItems?.length === 0) {
            const empty = createElement('li', 'elaris-selectbox__item elaris-selectbox__item--empty');
            empty.textContent = 'No results found';
            empty.style.cursor = 'default';
            empty.style.color = '#94a3b8';
            list.appendChild(empty);
        }
    }

    private _updateDisplay(): void {
        if (!this._displayEl) return;
        const selectedItem = this._options.dataSource?.find(item => this._getItemValue(item) === this._options.value);
        if (selectedItem) {
            this._displayEl.textContent = this._getItemDisplay(selectedItem);
            this._displayEl.style.color = 'inherit';
        } else {
            this._displayEl.textContent = this._options.placeholder || '';
            this._displayEl.style.color = '#94a3b8';
        }
    }

    private _getItemDisplay(item: any): string {
        if (typeof item === 'string') return item;
        if (this._options.displayExpr) return item[this._options.displayExpr];
        return String(item);
    }

    private _getItemValue(item: any): any {
        if (typeof item === 'string') return item;
        if (this._options.valueExpr) return item[this._options.valueExpr];
        return item;
    }
}
