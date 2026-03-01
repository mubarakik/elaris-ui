/**
 * Elaris UI — DataGrid Component
 *
 * The public-facing class that consumers interact with. It orchestrates
 * state management (datagrid.state) and rendering (datagrid.renderer),
 * but delegates all heavy lifting to those modules.
 */

import { resolveElement, deepMerge } from '../../core/utils.js';
import {
    createState,
    resolveColumns,
    sortData,
    updateData,
    applyFilters,
    goToPage,
    setPageSize,
    type ColumnDefinition,
    type RowData,
    type DataGridOptions,
    type GridState,
    type ColumnResizingOptions,
    type WordWrapOptions,
    type RowAlternationOptions,
    type SelectionOptions,
    type HoverStateOptions,
    type FocusedRowOptions,
    type PagingOptions,
    type PagerOptions,
    toggleGroup,
    updateGroupedFields,
    applySearch
} from './datagrid.state.js';
import { renderGrid, type GridCallbacks } from './datagrid.renderer.js';
import { attachResizeHandles, applyColumnWidths } from './datagrid.resizer.js';
import { HeaderFilter } from './datagrid.filter.js';

const DEFAULTS: DataGridOptions = {
    columns: [],
    dataSource: [],
    allowSorting: true,
    allowFiltering: true,
    columnResizing: { enabled: false },
    wordWrap: { enabled: true },
    showColumnLines: false,
    columnAutoWidth: false,
    rowAlternation: { enabled: true },
    selection: { enabled: false, mode: 'none' },
    hoverState: { enabled: true },
    focusedRow: { enabled: false },
    keyExpr: 'id',
    showBorders: true,
    noDataText: 'No data to display.',
    grouping: { enabled: false, autoExpandAll: false, rowTextBold: false },
    groupPanel: { visible: false, emptyPanelText: 'Drag a column header here to group by that column' },
    search: { enabled: false, mode: 'instant', delay: 500, placeholder: 'Search...', width: 250 },
    paging: { enabled: false, pageSize: 10 },
    pager: { visible: true, allowedPageSizes: [5, 10, 20], showPageSizeSelector: false, showInfo: false, showNavigationButtons: true, displayMode: 'full' },
    scrolling: { mode: 'standard', rowHeight: 40, overscanCount: 5 },
};

export class DataGrid {
    private _container: HTMLElement;
    private _options: DataGridOptions;
    private _state: GridState;
    private _searchTimer: any;
    private _callbacks: GridCallbacks = {
        onSort: (field: string) => {
            this._state = sortData(this._state, field);
            this._state = { ...this._state, currentPage: 0 };
            this._render();
        },
        onFilterClick: (field: string, anchor: HTMLElement) => {
            const col = this._state.columns.find(c => c.field === field);
            if (!col) return;

            const filter = new HeaderFilter(
                this._container,
                col,
                this._state.originalData,
                this._state.activeFilters[field],
                {
                    onApply: (selectedValues) => {
                        this._state = applyFilters(this._state, field, selectedValues);
                        this._state = { ...this._state, currentPage: 0 };
                        this._render();
                    },
                    onClose: () => { }
                }
            );
            filter.open(anchor);
        },
        onFilterChange: (field: string, value: any) => {
            this._state = applyFilters(this._state, field, value);
            this._state = { ...this._state, currentPage: 0 };
            this._render();
        },
        onHeaderResize: (field: string, width: number) => {
            this._handleResize(field, width);
            applyColumnWidths(this._container, this._state.columns, this._state.columnWidths);
        },
        onRowClick: (key: any, e: MouseEvent) => this._handleRowClick(key, e),
        onSelectAll: (checked: boolean) => this._handleSelectAll(checked),
        onRowSelectionChanged: (key: any, selected: boolean) => this._handleRowSelectionChanged(key, selected),
        onGroup: (field: string) => {
            const groupedFields = new Set(this._state.groupedFields);
            groupedFields.add(field);
            this._state = updateGroupedFields(this._state, Array.from(groupedFields), this._options.grouping?.autoExpandAll);
            this._render();
        },
        onUngroup: (field: string) => {
            const groupedFields = this._state.groupedFields.filter(f => f !== field);
            this._state = updateGroupedFields(this._state, groupedFields, this._options.grouping?.autoExpandAll);
            this._render();
        },
        onToggleGroup: (groupKey: string) => {
            this._state = toggleGroup(this._state, groupKey);
            this._render();
        },
        onReorderGroup: (field: string, toIndex: number) => {
            this._handleReorderGroup(field, toIndex);
        },
        onSearch: (query: string) => {
            const mode = this._options.search?.mode || 'instant';
            const delay = this._options.search?.delay || 500;

            if (mode === 'instant') {
                clearTimeout(this._searchTimer);
                this._searchTimer = setTimeout(() => {
                    this._state = applySearch(this._state, query);
                    this._state = { ...this._state, currentPage: 0 }; // Reset to first page on search
                    this._render();
                }, delay);
            } else {
                this._state = applySearch(this._state, query);
                this._state = { ...this._state, currentPage: 0 };
                this._render();
            }
        },
        onPageChange: (page: number) => {
            this._state = goToPage(this._state, page);
            this._render();
        },
        onPageSizeChange: (size: number) => {
            this._state = setPageSize(this._state, size);
            this._options.paging = { ...this._options.paging, pageSize: size };
            this._render();
        }
    };

    constructor(selector: string | HTMLElement, options: Partial<DataGridOptions> = {}) {
        this._container = resolveElement(selector);
        this._options = deepMerge({ ...DEFAULTS }, options) as DataGridOptions;
        this._state = createState(this._options);
        this._render();
    }

    reload(): void {
        this._state = updateData(this._state, this._options.dataSource);
        this._render();
    }

    option(key: 'allowSorting'): boolean | undefined;
    option(key: 'allowFiltering'): boolean | undefined;
    option(key: 'columnResizing'): ColumnResizingOptions | undefined;
    option(key: 'wordWrap'): WordWrapOptions | undefined;
    option(key: 'showColumnLines'): boolean | undefined;
    option(key: 'columnAutoWidth'): boolean | undefined;
    option(key: 'rowAlternation'): RowAlternationOptions | undefined;
    option(key: 'selection'): SelectionOptions | undefined;
    option(key: 'hoverState'): HoverStateOptions | undefined;
    option(key: 'focusedRow'): FocusedRowOptions | undefined;
    option(key: 'keyExpr'): string | undefined;
    option(key: 'showBorders'): boolean | undefined;
    option(key: 'noDataText'): string | undefined;
    option(key: 'columns', value: ColumnDefinition[]): void;
    option(key: 'dataSource', value: RowData[]): void;
    option(key: 'allowSorting', value: boolean): void;
    option(key: 'allowFiltering', value: boolean): void;
    option(key: 'columnResizing', value: ColumnResizingOptions): void;
    option(key: 'wordWrap', value: WordWrapOptions): void;
    option(key: 'showColumnLines', value: boolean): void;
    option(key: 'columnAutoWidth', value: boolean): void;
    option(key: 'rowAlternation', value: RowAlternationOptions): void;
    option(key: 'selection', value: SelectionOptions): void;
    option(key: 'hoverState', value: HoverStateOptions): void;
    option(key: 'focusedRow', value: FocusedRowOptions): void;
    option(key: 'keyExpr', value: string): void;
    option(key: 'showBorders', value: boolean): void;
    option(key: 'noDataText', value: string): void;
    option(key: 'sortByGroupSummaryInfo', value: import('./datagrid.state.js').SortByGroupSummaryInfo[]): void;
    option(key: 'paging'): PagingOptions | undefined;
    option(key: 'pager'): PagerOptions | undefined;
    option(key: 'paging', value: PagingOptions): void;
    option(key: 'pager', value: PagerOptions): void;
    option(key: string, value?: unknown): unknown | void {
        if (value === undefined) {
            return (this._options as any)[key];
        }

        (this._options as any)[key] = value;

        if (key === 'dataSource') {
            this._state = updateData(this._state, value as RowData[]);
        } else if (key === 'columns') {
            this._state = createState(this._options);
        } else if (key === 'selection') {
            this._state = {
                ...this._state,
                columns: resolveColumns(this._options)
            };
        } else if (key === 'grouping') {
            // Re-sync autoExpandAll and reset toggles if grouping options change
            this._state = updateGroupedFields(this._state, this._state.groupedFields, (value as any)?.autoExpandAll);
        } else if (key === 'paging') {
            const pagingVal = value as PagingOptions;
            if (pagingVal.pageSize !== undefined) {
                this._state = setPageSize(this._state, pagingVal.pageSize);
            }
        }

        this._render();
        return;
    }

    private _handleResize(field: string, width: number): void {
        this._state = {
            ...this._state,
            columnWidths: {
                ...this._state.columnWidths,
                [field]: width,
            },
        };
    }

    private _handleRowClick(key: any, _event: MouseEvent): void {
        const { focusedRow, selection } = this._options;

        // Handle Selection (Single mode)
        if (selection?.enabled && selection?.mode === 'single') {
            this._handleRowSelectionChanged(key, true);
        }

        // Handle Focusing
        if (focusedRow?.enabled) {
            this._state.focusedRowKey = key;
            this._render();
        }
    }

    private _handleSelectAll(checked: boolean): void {
        const keyExpr = this._options.keyExpr || 'id';
        const visibleData = this._state.data;
        const newSelected = new Set(this._state.selectedRowKeys);

        visibleData.forEach(row => {
            const key = row[keyExpr];
            if (checked) {
                newSelected.add(key);
            } else {
                newSelected.delete(key);
            }
        });

        this._state.selectedRowKeys = newSelected;
        this._render();
    }

    private _handleRowSelectionChanged(key: any, selected: boolean): void {
        const { selection, focusedRow } = this._options;
        const newSelected = new Set(this._state.selectedRowKeys);
        let stateChanged = false;

        if (selection?.mode === 'single') {
            newSelected.clear();
            if (selected) newSelected.add(key);
            stateChanged = true;
        } else {
            if (selected) {
                newSelected.add(key);
            } else {
                newSelected.delete(key);
            }
            stateChanged = true;
        }

        if (stateChanged) {
            this._state.selectedRowKeys = newSelected;

            // Optional: focusing the row when selecting via checkbox
            if (focusedRow?.enabled && selected) {
                this._state.focusedRowKey = key;
            }

            this._render();
        }
    }

    private _handleReorderGroup(field: string, toIndex: number): void {
        const fields = [...this._state.groupedFields];
        const fromIndex = fields.indexOf(field);
        if (fromIndex === -1) return;

        // Remove from old position
        fields.splice(fromIndex, 1);

        // Adjust toIndex if it was after the removal point
        let adjustedToIndex = toIndex;
        if (fromIndex < toIndex) {
            adjustedToIndex--;
        }

        // Insert at new position
        fields.splice(adjustedToIndex, 0, field);

        this._state = updateGroupedFields(this._state, fields, this._options.grouping?.autoExpandAll);

        // Use smooth layout animations if supported
        // @ts-ignore - document.startViewTransition is a modern API
        if (document.startViewTransition) {
            // @ts-ignore
            document.startViewTransition(() => this._render());
        } else {
            this._render();
        }
    }

    private _render(): void {
        // Capture focus state
        const activeElement = document.activeElement;
        let focusSelector: string | null = null;

        if (activeElement && this._container.contains(activeElement)) {
            const toolbarItem = activeElement.closest('.elaris-grid__toolbar-item');
            if (toolbarItem) {
                const name = toolbarItem.getAttribute('data-name');
                const widget = toolbarItem.getAttribute('data-widget');
                if (name) {
                    focusSelector = `.elaris-grid__toolbar-item[data-name="${name}"] input, .elaris-grid__toolbar-item[data-name="${name}"] button, .elaris-grid__toolbar-item[data-name="${name}"] .elaris-textbox__input`;
                } else if (widget) {
                    focusSelector = `.elaris-grid__toolbar-item[data-widget="${widget}"] input, .elaris-grid__toolbar-item[data-widget="${widget}"] button, .elaris-grid__toolbar-item[data-widget="${widget}"] .elaris-textbox__input`;
                }
            }
        }

        const renderedCols = renderGrid(this._container, this._state, this._callbacks, {
            allowSorting: this._options.allowSorting,
            allowFiltering: this._options.allowFiltering,
            wordWrap: this._options.wordWrap,
            columnResizingEnabled: this._options.columnResizing?.enabled,
            showColumnLines: this._options.showColumnLines,
            columnAutoWidth: this._options.columnAutoWidth,
            rowAlternation: this._options.rowAlternation,
            selection: this._options.selection,
            hoverState: this._options.hoverState,
            focusedRow: this._options.focusedRow,
            keyExpr: this._options.keyExpr,
            showBorders: this._options.showBorders,
            noDataText: this._options.noDataText,
            toolbar: this._getEffectiveToolbarOptions(),
            grouping: this._options.grouping,
            groupPanel: this._options.groupPanel,
            summary: this._options.summary,
            sortByGroupSummaryInfo: this._options.sortByGroupSummaryInfo,
            paging: this._options.paging,
            pager: this._options.pager,
            height: this._options.height,
            maxHeight: this._options.maxHeight,
            scrolling: this._options.scrolling,
        });

        if (Object.keys(this._state.columnWidths).length > 0) {
            applyColumnWidths(this._container, renderedCols, this._state.columnWidths);
        }

        if (this._options.columnResizing?.enabled) {
            const gridHeader = this._container.querySelector<HTMLElement>('.elaris-grid__header');
            if (gridHeader) {
                attachResizeHandles(gridHeader, renderedCols, (field, width) => {
                    this._handleResize(field, width);
                    applyColumnWidths(this._container, renderedCols, this._state.columnWidths);
                });
            }
        }

        // Restore focus
        if (focusSelector) {
            const elementToFocus = this._container.querySelector<HTMLElement>(focusSelector);
            if (elementToFocus) {
                elementToFocus.focus();
                // If it's an input, move cursor to end
                if (elementToFocus instanceof HTMLInputElement) {
                    const val = elementToFocus.value;
                    elementToFocus.value = '';
                    elementToFocus.value = val;
                }
            }
        }
    }

    /**
     * Internal helper to inject the Group Panel into the toolbar if it's not explicitly
     * defined in the toolbar items but enabled via `groupPanel.visible`.
     */
    private _getEffectiveToolbarOptions(): DataGridOptions['toolbar'] {
        const options = this._options.toolbar || { items: [] };
        const groupPanel = this._options.groupPanel;
        const search = this._options.search;

        let items = [...(options.items || [])];
        let changed = false;

        // 1. Reconcile Group Panel
        if (groupPanel?.visible) {
            const hasGroupPanel = items.some(item => item.name === 'groupPanel');
            if (!hasGroupPanel) {
                items.unshift({ name: 'groupPanel', widget: 'groupPanel', location: 'before' });
                changed = true;
            }
        }

        // 2. Reconcile Search Panel
        if (search?.enabled) {
            const searchIndex = items.findIndex(item => item.name === 'searchPanel' || item.widget === 'search');
            if (searchIndex === -1) {
                items.push({
                    name: 'searchPanel',
                    widget: 'search',
                    location: 'after',
                    options: {
                        placeholder: search.placeholder,
                        width: search.width,
                        // Passing search options directly so the renderer knows the mode
                        _searchOptions: search
                    }
                });
                changed = true;
            } else {
                // If it exists, ensure it has the correct search options
                const existing = items[searchIndex];
                items[searchIndex] = {
                    ...existing,
                    options: deepMerge(existing.options || {}, {
                        placeholder: search.placeholder,
                        width: search.width,
                        _searchOptions: search
                    })
                };
                changed = true;
            }
        } else {
            // Explicitly remove search widget if disabled
            const searchIndex = items.findIndex(item => item.name === 'searchPanel' || item.widget === 'search');
            if (searchIndex !== -1) {
                items.splice(searchIndex, 1);
                changed = true;
            }
        }

        return changed ? { ...options, items } : options;
    }
}
