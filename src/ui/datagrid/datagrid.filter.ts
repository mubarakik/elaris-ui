/**
 * Elaris UI — DataGrid Header Filter
 * 
 * Logic and UI for the column-specific filter dropdowns.
 */

import { createElement } from '../../core/utils.js';
import type { ColumnDefinition, RowData, HeaderFilterOptions } from './datagrid.state.js';
import { renderButton } from '../button/button.renderer.js';
import { TextBox } from '../inputs/textbox.js';
import { CheckBox } from '../inputs/checkbox.js';

export interface FilterDropdownCallbacks {
    onApply: (selectedValues: Set<any>) => void;
    onClose: () => void;
}

/**
 * Manages the lifecycle and UI of a single header filter dropdown.
 */
export class HeaderFilter {
    private _column: ColumnDefinition;
    private _originalData: RowData[];
    private _selectedValues: Set<any>;
    private _callbacks: FilterDropdownCallbacks;
    private _options: HeaderFilterOptions;

    private _container: HTMLElement;
    private _dropdownEl: HTMLElement | null = null;
    private _searchTextBox: TextBox | null = null;
    private _listContainer: HTMLElement | null = null;
    private _uniqueValues: any[] = [];
    private _filteredValues: any[] = [];

    constructor(
        container: HTMLElement,
        column: ColumnDefinition,
        originalData: RowData[],
        currentFilter: Set<any> | undefined,
        callbacks: FilterDropdownCallbacks
    ) {
        this._container = container;
        this._column = column;
        this._originalData = originalData;
        this._selectedValues = new Set(currentFilter || []);
        this._callbacks = callbacks;
        this._options = column.headerFilter || {};

        // Calculate unique values from the column
        this._calculateUniqueValues();
    }

    /** Opens the filter dropdown at the specified position. */
    open(anchor: HTMLElement): void {
        if (this._dropdownEl) return;

        this._dropdownEl = createElement('div', 'elaris-grid__filter-dropdown');

        // Add search if enabled
        if (this._options.search?.enabled !== false) {
            const searchContainer = createElement('div', 'elaris-grid__filter-search');
            this._searchTextBox = new TextBox(searchContainer, {
                placeholder: 'Search...',
                size: 'small',
                iconLeading: 'ri-search-line',
                onInput: () => this._onSearch()
            });
            this._dropdownEl.appendChild(searchContainer);
        }

        // List container
        this._listContainer = createElement('div', 'elaris-grid__filter-list');
        this._dropdownEl.appendChild(this._listContainer);

        // Footer with Apply/Reset
        const footer = createElement('div', 'elaris-grid__filter-footer');

        const resetBtnTarget = createElement('div');
        renderButton(resetBtnTarget, {
            text: 'Reset',
            type: 'text-primary',
            size: 'small',
            icon: 'ri-refresh-line',
            onClick: () => this._reset()
        });

        const applyBtnTarget = createElement('div');
        renderButton(applyBtnTarget, {
            text: 'Apply',
            type: 'text-primary',
            size: 'small',
            icon: 'ri-check-line',
            onClick: () => this._apply()
        });

        footer.appendChild(resetBtnTarget);
        footer.appendChild(applyBtnTarget);
        this._dropdownEl.appendChild(footer);

        // Ensure container is positioned to serve as a reference for absolute positioning
        if (getComputedStyle(this._container).position === 'static') {
            this._container.style.position = 'relative';
        }

        this._container.appendChild(this._dropdownEl);
        this._positionDropdown(anchor);
        this._renderList();

        // Close on outside click
        setTimeout(() => {
            window.addEventListener('mousedown', this._onOutsideClick);
        }, 0);
    }

    private _calculateUniqueValues(): void {
        const field = this._column.field;
        const values = new Set();

        this._originalData.forEach(row => {
            const val = row[field];
            if (val !== undefined && val !== null) {
                values.add(val);
            }
        });

        this._uniqueValues = Array.from(values).sort((a: any, b: any) => {
            if (typeof a === 'number' && typeof b === 'number') return a - b;
            return String(a).localeCompare(String(b));
        });
        this._filteredValues = [...this._uniqueValues];
    }

    private _onSearch(): void {
        const query = (this._searchTextBox?.value() as string || '').toLowerCase();
        const mode = this._options.search?.mode || 'contains';

        if (!query) {
            this._filteredValues = [...this._uniqueValues];
        } else {
            this._filteredValues = this._uniqueValues.filter(val => {
                const strVal = String(val).toLowerCase();
                return mode === 'startsWith'
                    ? strVal.startsWith(query)
                    : strVal.includes(query);
            });
        }
        this._renderList();
    }

    private _renderList(): void {
        if (!this._listContainer) return;
        this._listContainer.innerHTML = '';

        // Select All option
        if (this._options.allowSelectAll !== false) {
            const allSelected = this._filteredValues.every(v => this._selectedValues.has(v));
            this._listContainer.appendChild(this._createItem('Select All', allSelected, true));
        }

        this._filteredValues.forEach(val => {
            const isChecked = this._selectedValues.has(val);
            this._listContainer?.appendChild(this._createItem(val, isChecked, false));
        });
    }

    private _createItem(value: any, checked: boolean, isSelectAll: boolean): HTMLElement {
        const itemContainer = createElement('div', 'elaris-grid__filter-item');

        new CheckBox(itemContainer, {
            text: String(value),
            value: checked,
            onValueChanged: (e) => {
                const isChecked = e.value;
                if (isSelectAll) {
                    if (isChecked) {
                        this._filteredValues.forEach(v => this._selectedValues.add(v));
                    } else {
                        this._filteredValues.forEach(v => this._selectedValues.delete(v));
                    }
                } else {
                    if (isChecked) {
                        this._selectedValues.add(value);
                    } else {
                        this._selectedValues.delete(value);
                    }
                }
                this._renderList();
            }
        });

        return itemContainer;
    }

    private _positionDropdown(anchor: HTMLElement): void {
        if (!this._dropdownEl) return;

        const anchorRect = anchor.getBoundingClientRect();
        const containerRect = this._container.getBoundingClientRect();

        // Calculate position relative to the container
        const top = anchorRect.bottom - containerRect.top + 5;
        const left = anchorRect.right - containerRect.left - 200;

        this._dropdownEl.style.top = `${top}px`;
        this._dropdownEl.style.left = `${left}px`;
    }

    private _onOutsideClick = (e: MouseEvent): void => {
        if (this._dropdownEl && !this._dropdownEl.contains(e.target as Node)) {
            this.close();
        }
    };

    private _apply(): void {
        this._callbacks.onApply(new Set(this._selectedValues));
        this.close();
    }

    private _reset(): void {
        this._selectedValues.clear();
        this._callbacks.onApply(new Set());
        this.close();
    }

    close(): void {
        if (this._dropdownEl) {
            this._dropdownEl.remove();
            this._dropdownEl = null;
            window.removeEventListener('mousedown', this._onOutsideClick);
            this._callbacks.onClose();
        }
    }
}
