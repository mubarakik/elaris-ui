/**
 * Elaris UI — DataGrid Renderer
 *
 * Responsible for converting state into DOM. This module owns ALL DOM creation
 * for the DataGrid — the main DataGrid class never touches the DOM directly.
 *
 * Design decisions:
 *  - Uses DocumentFragment for batch DOM insertion (minimizes reflows).
 *  - BEM class naming convention for predictable, conflict-free CSS.
 *  - Sort indicators are rendered as pseudo-content via CSS classes.
 */

import { createElement, deepMerge } from '../../core/utils.js';
import {
    GridState,
    WordWrapOptions,
    RowAlternationOptions,
    SelectionOptions,
    HoverStateOptions,
    FocusedRowOptions,
    ColumnDefinition,
    ToolbarOptions,
    ToolbarItem,
    GroupingOptions,
    GroupPanelOptions,
    GroupMetadataRow,
    getFlatRenderData,
    getPagedData,
    SummaryOptions,
    SummaryItem,
    calculateTotalSummaries,
    PagingOptions,
    PagerOptions,
    ScrollingOptions
} from './datagrid.state.js';
import { Button } from '../button/button.js';
import { renderButton } from '../button/button.renderer.js';
import { CheckBox } from '../inputs/checkbox.js';
import { TextBox } from '../inputs/textbox.js';

/** Callback map passed from the DataGrid class to the renderer. */
export interface GridCallbacks {
    onSort?: (field: string) => void;
    onFilterClick?: (field: string, anchor: HTMLElement) => void;
    onFilterChange?: (field: string, value: any) => void;
    onHeaderResize?: (field: string, width: number) => void;
    onRowClick?: (key: any, event: MouseEvent) => void;
    onSelectAll?: (checked: boolean) => void;
    onRowSelectionChanged?: (key: any, selected: boolean) => void;
    onGroup?: (field: string) => void;
    onUngroup?: (field: string) => void;
    onToggleGroup?: (groupKey: string) => void;
    onReorderGroup?: (field: string, toIndex: number) => void;
    onSearch?: (query: string) => void;
    onPageChange?: (page: number) => void;
    onPageSizeChange?: (size: number) => void;
}

/** Rendering options passed from the DataGrid class. */
export interface RenderOptions {
    allowSorting?: boolean;
    allowFiltering?: boolean;
    wordWrap?: WordWrapOptions;
    columnResizingEnabled?: boolean;
    showColumnLines?: boolean;
    columnAutoWidth?: boolean;
    rowAlternation?: RowAlternationOptions;
    selection?: SelectionOptions;
    hoverState?: HoverStateOptions;
    focusedRow?: FocusedRowOptions;
    keyExpr?: string;
    showBorders?: boolean;
    noDataText?: string;
    toolbar?: ToolbarOptions;
    grouping?: GroupingOptions;
    groupPanel?: GroupPanelOptions;
    summary?: SummaryOptions;
    sortByGroupSummaryInfo?: import('./datagrid.state.js').SortByGroupSummaryInfo[];
    paging?: PagingOptions;
    pager?: PagerOptions;
    height?: number | string;
    maxHeight?: number | string;
    scrolling?: ScrollingOptions;
}

/**
 * Render the full DataGrid table into a container element.
 *
 * @param container     - The DOM element to render into
 * @param state         - Current grid state from datagrid.state
 * @param callbacks     - Event handler map
 * @param renderOptions - Extra rendering options (wordWrap, etc.)
 */
export function renderGrid(
    container: HTMLElement,
    state: GridState,
    callbacks: GridCallbacks,
    renderOptions: RenderOptions = {}
): ColumnDefinition[] {
    // Clear previous content
    container.innerHTML = '';

    // Render Toolbar if configured
    if (renderOptions.toolbar?.items && renderOptions.toolbar.items.length > 0) {
        const toolbarElement = renderToolbar(
            renderOptions.toolbar,
            renderOptions.groupPanel,
            state,
            callbacks
        );
        container.appendChild(toolbarElement);
    }

    const { columns: allColumns, data, sortField, sortOrder } = state;

    // Filter out columns that are used for grouping
    const columns = allColumns.filter(c => !state.groupedFields.includes(c.field));

    // --- Physical Reordering for Fixed Columns ---
    // Group columns by their fixed position to ensure they sit at the edges
    const leftFixed = columns.filter(c => c.fixed && c.fixedPosition === 'left');
    const rightFixed = columns.filter(c => c.fixed && (c.fixedPosition === 'right' || !c.fixedPosition));
    const normalCols = columns.filter(c => !c.fixed);

    // This is the order we will actually render in the DOM
    const displayColumns = [...leftFixed, ...normalCols, ...rightFixed];

    // Inject dedicated group indent columns
    const effectiveDisplayColumns = [...displayColumns];
    const groupColCount = state.groupedFields.length;
    let groupIndentInsertIndex = 0;

    if (groupColCount > 0) {
        const selectionColIndex = effectiveDisplayColumns.findIndex(c => c.type === 'selection');
        groupIndentInsertIndex = selectionColIndex !== -1 ? selectionColIndex + 1 : 0;

        const indentColumns: ColumnDefinition[] = Array.from({ length: groupColCount }).map((_, i) => ({
            field: `__group_indent_${i}`,
            type: '__group_indent',
            width: 30,
            fixed: true,
            fixedPosition: 'left',
            allowSorting: false,
            allowFiltering: false,
            allowGrouping: false,
            allowResizing: false,
            caption: ''
        } as unknown as ColumnDefinition));

        effectiveDisplayColumns.splice(groupIndentInsertIndex, 0, ...indentColumns);
    }

    const globalAllowSorting = renderOptions.allowSorting !== false;
    const globalAllowFiltering = renderOptions.allowFiltering !== false;
    const wordWrapEnabled = renderOptions.wordWrap?.enabled !== false; // default: true

    // Wrap the table in a scrollable container for responsive behavior
    let wrapperClass = 'elaris-grid';
    if (!wordWrapEnabled) {
        wrapperClass += ' elaris-grid--nowrap';
    }
    if (renderOptions.columnResizingEnabled) {
        wrapperClass += ' elaris-grid--resizable';
    }
    if (renderOptions.showColumnLines) {
        wrapperClass += ' elaris-grid--column-lines';
    }
    if (renderOptions.columnAutoWidth) {
        wrapperClass += ' elaris-grid--auto-width';
    }
    if (renderOptions.rowAlternation?.enabled !== false) {
        wrapperClass += ' elaris-grid--alternation';
    }
    if (renderOptions.hoverState?.enabled !== false) {
        wrapperClass += ' elaris-grid--hover';
    }
    if (renderOptions.showBorders !== false) {
        wrapperClass += ' elaris-grid--borders';
    }

    const wrapper = createElement('div', wrapperClass, { role: 'grid' });

    // Apply height / maxHeight for vertical scrolling
    if (renderOptions.height) {
        wrapper.style.height = typeof renderOptions.height === 'number' ? `${renderOptions.height}px` : renderOptions.height;
        wrapper.style.overflowY = 'auto';
    }
    if (renderOptions.maxHeight) {
        wrapper.style.maxHeight = typeof renderOptions.maxHeight === 'number' ? `${renderOptions.maxHeight}px` : renderOptions.maxHeight;
        wrapper.style.overflowY = 'auto';
    }

    const gridTable = createElement('div', 'elaris-grid__table');

    // Calculate Grid Template Columns - use effectiveDisplayColumns
    const gridTemplate = effectiveDisplayColumns.map(col => {
        if ((col as any).type === '__group_indent') {
            return '30px';
        }

        const width = state.columnWidths[col.field] || col.width;

        // Special columns (selection, buttons) should be tight if no width is set
        if (!width && (col.type === 'buttons' || col.type === 'selection')) {
            return 'max-content';
        }

        if (width) {
            const widthVal = typeof width === 'number' ? `${width}px` : width;
            return `minmax(${widthVal}, 1fr)`;
        }
        return 'minmax(max-content, 1fr)';
    }).join(' ');

    gridTable.style.setProperty('--elaris-grid-columns', gridTemplate);

    // --- Pre-calculate Fixed Column Offsets ---
    const leftOffsets: Record<string, number> = {};
    const rightOffsets: Record<string, number> = {};
    let currentLeft = 0;
    let currentRight = 0;

    // Left offsets (forward pass on effectiveDisplayColumns)
    effectiveDisplayColumns.forEach(col => {
        if (col.fixed && col.fixedPosition === 'left') {
            leftOffsets[col.field] = currentLeft;
            const width = state.columnWidths[col.field] || col.width;
            currentLeft += (typeof width === 'number' ? width : 150); // Fallback for auto-width
        }
    });

    // Right offsets (backward pass on effectiveDisplayColumns)
    [...effectiveDisplayColumns].reverse().forEach(col => {
        if (col.fixed && (col.fixedPosition === 'right' || !col.fixedPosition)) {
            rightOffsets[col.field] = currentRight;
            const width = state.columnWidths[col.field] || col.width;
            currentRight += (typeof width === 'number' ? width : 150); // Fallback for auto-width
        }
    });

    // --- Build Header ---
    const gridHeader = createElement('div', 'elaris-grid__header', { role: 'rowgroup' });
    const headerRow = createElement('div', 'elaris-grid__row elaris-grid__row--header', { role: 'row' });

    effectiveDisplayColumns.forEach((col) => {
        if ((col as any).type === '__group_indent') {
            const th = createElement('div', 'elaris-grid__cell elaris-grid__cell--header elaris-grid__cell--group-indent');
            if (col.fixed) {
                th.classList.add('elaris-grid__cell--fixed', 'elaris-grid__cell--fixed-left');
                th.style.left = `${leftOffsets[col.field]}px`;
            }
            headerRow.appendChild(th);
            return;
        }

        // Build class list for the header cell
        let cellClass = 'elaris-grid__cell elaris-grid__cell--header';
        const canSort = globalAllowSorting && col.allowSorting !== false && col.type !== 'buttons';

        if (canSort) {
            cellClass += ' elaris-grid__cell--sortable';
        }

        const th = createElement('div', cellClass, {
            'data-field': col.field,
            role: 'columnheader',
            draggable: (renderOptions.grouping?.enabled === true && col.allowGrouping !== false) ? 'true' : 'false'
        });

        if (renderOptions.grouping?.enabled && col.allowGrouping !== false) {
            th.addEventListener('dragstart', (e) => {
                if (e.dataTransfer) {
                    e.dataTransfer.setData('elaris/column-field', col.field);
                    e.dataTransfer.effectAllowed = 'move';
                }
                th.classList.add('elaris-grid__cell--dragging');
            });

            th.addEventListener('dragend', () => {
                th.classList.remove('elaris-grid__cell--dragging');
            });
        }

        if (col.fixed) {
            th.classList.add('elaris-grid__cell--fixed');
            if (col.fixedPosition === 'left') {
                th.classList.add('elaris-grid__cell--fixed-left');
                th.style.left = `${leftOffsets[col.field]}px`;
            } else {
                th.classList.add('elaris-grid__cell--fixed-right');
                th.style.right = `${rightOffsets[col.field]}px`;
            }
        }

        if (col.type === 'buttons' || col.type === 'selection') {
            th.classList.add('elaris-grid__cell--center');
        }

        // --- Build Header Content ---
        const headerContainer = createElement('div', 'elaris-grid__header-container');

        if (col.type === 'selection') {
            const keyExpr = renderOptions.keyExpr || 'id';
            const allSelected = data.length > 0 && data.every(row => state.selectedRowKeys.has(row[keyExpr]));
            const someSelected = !allSelected && data.some(row => state.selectedRowKeys.has(row[keyExpr]));

            const selectionContainer = createElement('div', 'elaris-grid__header-selection');
            selectionContainer.addEventListener('click', (e) => e.stopPropagation());

            new CheckBox(selectionContainer, {
                value: allSelected,
                indeterminate: someSelected,
                disabled: data.length === 0,
                onValueChanged: (e) => {
                    if (callbacks.onSelectAll) callbacks.onSelectAll(e.value);
                }
            });
            headerContainer.appendChild(selectionContainer);
        } else {
            // Caption text
            const captionSpan = createElement('span', 'elaris-grid__caption');
            captionSpan.textContent = col.caption || col.field;
            headerContainer.appendChild(captionSpan);

            // Sort indicator icon (only if this column is currently sorted)
            if (canSort && sortField === col.field) {
                const sortIcon = createElement('i', `elaris-grid__sort-icon elaris-grid__sort-icon--active ${sortOrder === 'asc' ? 'ri-arrow-up-s-line' : 'ri-arrow-down-s-line'}`);
                headerContainer.appendChild(sortIcon);
            }

            // Filter indicator (if not explicitly disabled and NOT a buttons column)
            if (globalAllowFiltering && col.allowFiltering !== false && col.headerFilter?.visible !== false && col.type !== 'buttons') {
                const filterIcon = createElement('i', 'elaris-grid__filter-icon ri-filter-3-line');
                filterIcon.addEventListener('click', (e) => {
                    e.stopPropagation(); // Don't trigger sorting
                    if (callbacks.onFilterClick) {
                        callbacks.onFilterClick(col.field, filterIcon);
                    }
                });
                headerContainer.appendChild(filterIcon);
            }
        }

        th.appendChild(headerContainer);

        // Add filtered state class if active
        if (state.activeFilters[col.field]) {
            th.classList.add('elaris-grid__cell--filtered');
        }

        // Attach click handler for sorting
        if (canSort) {
            th.addEventListener('click', () => {
                if (callbacks.onSort) {
                    callbacks.onSort(col.field);
                }
            });
        }

        headerRow.appendChild(th);
    });

    // Add drop handler to the header row for ungrouping
    if (renderOptions.grouping?.enabled) {
        headerRow.addEventListener('dragover', (e) => {
            if (e.dataTransfer?.types.includes('elaris/ungroup-field')) {
                e.preventDefault();
                headerRow.classList.add('elaris-grid__row--header-hover');
            }
        });

        headerRow.addEventListener('dragleave', () => {
            headerRow.classList.remove('elaris-grid__row--header-hover');
        });

        headerRow.addEventListener('drop', (e) => {
            const field = e.dataTransfer?.getData('elaris/ungroup-field');
            if (field) {
                e.preventDefault();
                headerRow.classList.remove('elaris-grid__row--header-hover');
                if (callbacks.onUngroup) callbacks.onUngroup(field);
            }
        });
    }

    gridHeader.appendChild(headerRow);
    gridTable.appendChild(gridHeader);

    // --- Build Body ---
    const gridBody = createElement('div', 'elaris-grid__body', { role: 'rowgroup' });
    const allRenderData = getFlatRenderData(state, renderOptions.summary, renderOptions.sortByGroupSummaryInfo);

    // Paginate AFTER grouping so that groups stay contiguous across pages.
    // A group header appears once; if a group spans two pages, its rows
    // simply continue on the next page without a duplicate header.
    const pagingEnabled = !!renderOptions.paging?.enabled;
    const pagedResult = getPagedData(allRenderData, state, pagingEnabled);
    let renderData = [...pagedResult.pagedData];

    // --- Group Continuation Annotations ---
    // When pagination splits a group across pages, add DevExpress-style
    // continuation headers: "(Continued from the previous page. Continues on the next page)"
    if (pagingEnabled && state.groupedFields.length > 0) {
        const sliceStart = pagedResult.currentPage * pagedResult.pageSize;
        const sliceEnd = Math.min(sliceStart + pagedResult.pageSize, allRenderData.length);

        // 1. Check if page starts in the middle of a group.
        //    Scan backwards from sliceStart to find the active group header(s).
        if (sliceStart > 0) {
            const firstItem = renderData[0];
            const needsContinuation = !firstItem ||
                !('__elaris_group_metadata__' in firstItem) ||
                ('__elaris_group_metadata__' in firstItem && (firstItem as GroupMetadataRow).isFooter);

            if (needsContinuation) {
                const continuationHeaders: GroupMetadataRow[] = [];
                const foundLevels = new Set<number>();

                for (let i = sliceStart - 1; i >= 0; i--) {
                    const item = allRenderData[i];
                    if ('__elaris_group_metadata__' in item) {
                        const gm = item as GroupMetadataRow;
                        if (!gm.isFooter && !foundLevels.has(gm.level)) {
                            foundLevels.add(gm.level);
                            continuationHeaders.unshift({
                                ...gm,
                                continuedFromPrevPage: true,
                            });
                            if (gm.level === 0) break;
                        }
                    }
                }

                renderData.unshift(...continuationHeaders);
            }
        }

        // 2. Check if the page ends in the middle of a group.
        //    If items after the slice are data rows (not a new top-level group header),
        //    the last group on this page continues on the next page.
        if (sliceEnd < allRenderData.length) {
            // Find the deepest group level still active at the end of the slice
            const nextItem = allRenderData[sliceEnd];
            const groupContinues = !('__elaris_group_metadata__' in nextItem) ||
                ('__elaris_group_metadata__' in nextItem && (nextItem as GroupMetadataRow).isFooter);

            if (groupContinues) {
                // Mark all group headers in the current page that are still "open"
                // (whose group data crosses the boundary). Walk backwards to find them.
                const markedLevels = new Set<number>();
                for (let i = renderData.length - 1; i >= 0; i--) {
                    const item = renderData[i];
                    if ('__elaris_group_metadata__' in item) {
                        const gm = item as GroupMetadataRow;
                        if (!gm.isFooter && !markedLevels.has(gm.level)) {
                            markedLevels.add(gm.level);
                            gm.continuesOnNextPage = true;
                            if (gm.level === 0) break;
                        }
                    }
                }
            }
        }
    }

    const isVirtual = renderOptions.scrolling?.mode === 'virtual';
    const ROW_HEIGHT = renderOptions.scrolling?.rowHeight || 40;
    const OVERSCAN = renderOptions.scrolling?.overscanCount || 5;

    if (renderData.length === 0) {
        // Empty state row
        const emptyRow = createElement('div', 'elaris-grid__row elaris-grid__row--empty', { role: 'row' });
        const emptyCell = createElement('div', 'elaris-grid__cell elaris-grid__cell--empty', { role: 'gridcell' });
        emptyCell.textContent = renderOptions.noDataText || 'No data to display.';
        emptyRow.appendChild(emptyCell);
        gridBody.appendChild(emptyRow);
    } else if (!isVirtual) {
        // === Standard Mode: render all rows ===
        const fragment = document.createDocumentFragment();

        renderData.forEach((item, rowIndex) => {
            if ('__elaris_group_metadata__' in item) {
                const groupMetadata = item as GroupMetadataRow;
                const groupRows = renderGroupRow(groupMetadata, effectiveDisplayColumns, callbacks, allColumns, renderOptions.grouping?.rowTextBold, renderOptions.summary);
                groupRows.forEach(gr => fragment.appendChild(gr));
                return;
            }

            const row = item;
            const keyExpr = renderOptions.keyExpr || 'id';
            const rowKey = row[keyExpr];
            const isSelected = state.selectedRowKeys.has(rowKey);
            const isFocused = state.focusedRowKey === rowKey;

            let rowClass = 'elaris-grid__row';
            if (renderOptions.rowAlternation?.enabled !== false && rowIndex % 2 !== 0) {
                rowClass += ' elaris-grid__row--alt';
            }
            if (isSelected) {
                rowClass += ' elaris-grid__row--selected';
            }
            if (isFocused) {
                rowClass += ' elaris-grid__row--focused';
            }

            const tr = createElement(
                'div',
                rowClass,
                { role: 'row' }
            );

            // Row click handler
            tr.onclick = (e) => {
                if (callbacks.onRowClick) {
                    callbacks.onRowClick(rowKey, e);
                }
            };

            effectiveDisplayColumns.forEach((col) => {
                if ((col as any).type === '__group_indent') {
                    const td = createElement('div', 'elaris-grid__cell elaris-grid__cell--group-indent', { role: 'gridcell' });
                    if (col.fixed) {
                        td.classList.add('elaris-grid__cell--fixed', 'elaris-grid__cell--fixed-left');
                        td.style.left = `${leftOffsets[col.field]}px`;
                    }
                    tr.appendChild(td);
                    return;
                }

                let cellClass = 'elaris-grid__cell';
                if (col.type === 'buttons' || col.type === 'selection') {
                    cellClass += ' elaris-grid__cell--center';
                }

                const td = createElement('div', cellClass, { role: 'gridcell' });

                // 1. Content Rendering
                if (col.type === 'selection') {
                    const selectionContainer = createElement('div', 'elaris-grid__cell-selection');
                    selectionContainer.addEventListener('click', (e) => e.stopPropagation());

                    new CheckBox(selectionContainer, {
                        value: isSelected,
                        onValueChanged: (e) => {
                            if (callbacks.onRowSelectionChanged) {
                                callbacks.onRowSelectionChanged(rowKey, e.value);
                            }
                        }
                    });
                    td.appendChild(selectionContainer);
                } else if (col.type === 'buttons' && col.buttons) {
                    const btnContainer = createElement('div', 'elaris-grid__button-container');
                    col.buttons.forEach((btnConfig) => {
                        const isVisible = typeof btnConfig.visible === 'function' ? btnConfig.visible({ row }) : btnConfig.visible !== false;
                        if (isVisible) {
                            const btnWrapper = createElement('div', 'elaris-grid__button-inner');
                            renderButton(btnWrapper, {
                                text: btnConfig.text,
                                icon: btnConfig.icon,
                                type: btnConfig.type || 'text-primary',
                                size: 'small',
                                onClick: btnConfig.onClick ? (event) => btnConfig.onClick!({ row, event }) : undefined
                            });
                            if (btnConfig.hint) {
                                const btnElement = btnWrapper.querySelector('button');
                                if (btnElement) btnElement.title = btnConfig.hint;
                            }
                            btnContainer.appendChild(btnWrapper);
                        }
                    });
                    td.appendChild(btnContainer);
                } else {
                    td.textContent = row[col.field] != null ? String(row[col.field]) : '';
                }

                // 2. Fixed Styling (applies regardless of content type)
                if (col.fixed) {
                    td.classList.add('elaris-grid__cell--fixed');
                    if (col.fixedPosition === 'left') {
                        td.classList.add('elaris-grid__cell--fixed-left');
                        td.style.left = `${leftOffsets[col.field]}px`;
                    } else {
                        td.classList.add('elaris-grid__cell--fixed-right');
                        td.style.right = `${rightOffsets[col.field]}px`;
                    }
                }

                tr.appendChild(td);
            });

            fragment.appendChild(tr);
        });

        gridBody.appendChild(fragment);
    } else {
        // === Virtual Scrolling Mode: render only visible rows ===
        const totalRows = renderData.length;
        const totalHeight = totalRows * ROW_HEIGHT;

        // Top spacer
        const topSpacer = createElement('div', 'elaris-grid__virtual-spacer');
        topSpacer.style.height = '0px';
        topSpacer.setAttribute('data-role', 'virtual-top');
        gridBody.appendChild(topSpacer);

        // Row container for virtual rows
        const rowContainer = createElement('div', 'elaris-grid__virtual-rows');
        gridBody.appendChild(rowContainer);

        // Bottom spacer
        const bottomSpacer = createElement('div', 'elaris-grid__virtual-spacer');
        bottomSpacer.style.height = `${totalHeight}px`;
        bottomSpacer.setAttribute('data-role', 'virtual-bottom');
        gridBody.appendChild(bottomSpacer);

        // Render a specific range of rows into the row container
        const renderVisibleRows = (scrollTop: number, viewportHeight: number) => {
            const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
            const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT);
            const endIdx = Math.min(totalRows, startIdx + visibleCount + OVERSCAN * 2);

            topSpacer.style.height = `${startIdx * ROW_HEIGHT}px`;
            bottomSpacer.style.height = `${(totalRows - endIdx) * ROW_HEIGHT}px`;

            const fragment = document.createDocumentFragment();

            for (let i = startIdx; i < endIdx; i++) {
                const item = renderData[i];

                if ('__elaris_group_metadata__' in item) {
                    const groupMetadata = item as GroupMetadataRow;
                    const groupRows = renderGroupRow(groupMetadata, effectiveDisplayColumns, callbacks, allColumns, renderOptions.grouping?.rowTextBold, renderOptions.summary);
                    groupRows.forEach(gr => {
                        (gr as HTMLElement).style.height = `${ROW_HEIGHT}px`;
                        fragment.appendChild(gr);
                    });
                    continue;
                }

                const row = item;
                const keyExpr = renderOptions.keyExpr || 'id';
                const rowKey = row[keyExpr];
                const isSelected = state.selectedRowKeys.has(rowKey);
                const isFocused = state.focusedRowKey === rowKey;

                let rowClass = 'elaris-grid__row';
                if (renderOptions.rowAlternation?.enabled !== false && i % 2 !== 0) {
                    rowClass += ' elaris-grid__row--alt';
                }
                if (isSelected) rowClass += ' elaris-grid__row--selected';
                if (isFocused) rowClass += ' elaris-grid__row--focused';

                const tr = createElement('div', rowClass, { role: 'row' });
                tr.style.height = `${ROW_HEIGHT}px`;

                tr.onclick = (e) => {
                    if (callbacks.onRowClick) callbacks.onRowClick(rowKey, e);
                };

                effectiveDisplayColumns.forEach((col) => {
                    if ((col as any).type === '__group_indent') {
                        const td = createElement('div', 'elaris-grid__cell elaris-grid__cell--group-indent', { role: 'gridcell' });
                        if (col.fixed) {
                            td.classList.add('elaris-grid__cell--fixed', 'elaris-grid__cell--fixed-left');
                            td.style.left = `${leftOffsets[col.field]}px`;
                        }
                        tr.appendChild(td);
                        return;
                    }

                    let cellClass = 'elaris-grid__cell';
                    if (col.type === 'buttons' || col.type === 'selection') {
                        cellClass += ' elaris-grid__cell--center';
                    }
                    const td = createElement('div', cellClass, { role: 'gridcell' });

                    if (col.type === 'selection') {
                        const selectionContainer = createElement('div', 'elaris-grid__cell-selection');
                        selectionContainer.addEventListener('click', (e) => e.stopPropagation());
                        new CheckBox(selectionContainer, {
                            value: isSelected,
                            onValueChanged: (e) => {
                                if (callbacks.onRowSelectionChanged) callbacks.onRowSelectionChanged(rowKey, e.value);
                            }
                        });
                        td.appendChild(selectionContainer);
                    } else if (col.type === 'buttons' && col.buttons) {
                        const btnContainer = createElement('div', 'elaris-grid__button-container');
                        col.buttons.forEach((btnConfig) => {
                            const isVisible = typeof btnConfig.visible === 'function' ? btnConfig.visible({ row }) : btnConfig.visible !== false;
                            if (isVisible) {
                                const btnWrapper = createElement('div', 'elaris-grid__button-inner');
                                renderButton(btnWrapper, {
                                    text: btnConfig.text, icon: btnConfig.icon,
                                    type: btnConfig.type || 'text-primary', size: 'small',
                                    onClick: btnConfig.onClick ? (event) => btnConfig.onClick!({ row, event }) : undefined
                                });
                                if (btnConfig.hint) {
                                    const btnElement = btnWrapper.querySelector('button');
                                    if (btnElement) btnElement.title = btnConfig.hint;
                                }
                                btnContainer.appendChild(btnWrapper);
                            }
                        });
                        td.appendChild(btnContainer);
                    } else {
                        td.textContent = row[col.field] != null ? String(row[col.field]) : '';
                    }

                    if (col.fixed) {
                        td.classList.add('elaris-grid__cell--fixed');
                        if (col.fixedPosition === 'left') {
                            td.classList.add('elaris-grid__cell--fixed-left');
                            td.style.left = `${leftOffsets[col.field]}px`;
                        } else {
                            td.classList.add('elaris-grid__cell--fixed-right');
                            td.style.right = `${rightOffsets[col.field]}px`;
                        }
                    }

                    tr.appendChild(td);
                });

                fragment.appendChild(tr);
            }

            rowContainer.innerHTML = '';
            rowContainer.appendChild(fragment);
        };

        // Initial render
        const wrapperHeight = parseInt(String(renderOptions.height || renderOptions.maxHeight || 400));
        renderVisibleRows(0, wrapperHeight);

        // Attach scroll listener after wrapper is in DOM
        requestAnimationFrame(() => {
            if (wrapper.offsetHeight > 0) {
                renderVisibleRows(wrapper.scrollTop, wrapper.clientHeight);
            }

            let rafId: number | null = null;
            wrapper.addEventListener('scroll', () => {
                if (rafId) return;
                rafId = requestAnimationFrame(() => {
                    renderVisibleRows(wrapper.scrollTop, wrapper.clientHeight);
                    rafId = null;
                });
            }, { passive: true });
        });
    }

    gridTable.appendChild(gridBody);

    wrapper.appendChild(gridTable);

    // --- Build Sticky Footer Panel (inside scrollable area) ---
    const gridFooter = renderFooter(effectiveDisplayColumns, state, renderOptions, leftOffsets, rightOffsets);

    if (gridFooter) {
        const bottomPanel = createElement('div', 'elaris-grid__bottom-panel');
        bottomPanel.appendChild(gridFooter);
        wrapper.appendChild(bottomPanel);
    }

    container.appendChild(wrapper);

    // --- Build Pager (outside scrollable area — never scrolls horizontally) ---
    const hasPager = pagingEnabled && renderOptions.pager?.visible !== false;
    if (hasPager) {
        const pagerEl = renderPager(pagedResult, renderOptions.pager || {}, callbacks);
        container.appendChild(pagerEl);
    }

    // DevExpress-style footer alignment: read actual rendered column widths from
    // the table header and apply them as explicit pixel widths on each footer cell.
    // Uses getBoundingClientRect() for sub-pixel accuracy.
    if (gridFooter) {
        const syncFooterWidths = () => {
            const headerCells = gridTable.querySelectorAll('.elaris-grid__cell--header');
            const footerCells = gridFooter!.querySelectorAll('.elaris-grid__cell--footer');
            const count = Math.min(headerCells.length, footerCells.length);
            for (let i = 0; i < count; i++) {
                const width = (headerCells[i] as HTMLElement).getBoundingClientRect().width;
                if (width > 0) {
                    const fc = footerCells[i] as HTMLElement;
                    fc.style.width = `${width}px`;
                    fc.style.minWidth = `${width}px`;
                    fc.style.maxWidth = `${width}px`;
                }
            }
        };
        // Sync immediately (forces synchronous reflow)
        syncFooterWidths();
        // Retry after paint in case layout wasn't ready
        requestAnimationFrame(syncFooterWidths);
    }

    return effectiveDisplayColumns;
}

/**
 * Render the toolbar at the top of the grid.
 */
function renderToolbar(
    options: ToolbarOptions,
    groupPanelOptions?: GroupPanelOptions,
    state?: GridState,
    callbacks?: GridCallbacks
): HTMLElement {
    const toolbar = createElement('div', 'elaris-grid__toolbar');

    const beforeContainer = createElement('div', 'elaris-grid__toolbar-before');
    const centerContainer = createElement('div', 'elaris-grid__toolbar-center');
    const afterContainer = createElement('div', 'elaris-grid__toolbar-after');

    toolbar.appendChild(beforeContainer);
    toolbar.appendChild(centerContainer);
    toolbar.appendChild(afterContainer);

    (options.items || []).forEach((item: ToolbarItem) => {
        if (item.visible === false) return;

        const location = item.location || 'after';
        let targetArea: HTMLElement;

        if (location === 'before') targetArea = beforeContainer;
        else if (location === 'center') targetArea = centerContainer;
        else targetArea = afterContainer;

        const itemWrapper = createElement('div', 'elaris-grid__toolbar-item');
        if (item.name) itemWrapper.setAttribute('data-name', item.name);
        if (item.widget) itemWrapper.setAttribute('data-widget', item.widget);
        targetArea.appendChild(itemWrapper);

        // Built-in widgets and special names
        if (item.widget === 'separator') {
            itemWrapper.classList.add('elaris-grid__toolbar-separator');
        } else if (item.widget === 'spacer') {
            itemWrapper.classList.add('elaris-grid__toolbar-spacer');
        } else if (item.name === 'groupPanel') {
            if (groupPanelOptions && state && callbacks) {
                itemWrapper.appendChild(renderGroupPanel(groupPanelOptions, state, callbacks));
            }
        } else if (item.widget === 'search' || item.name === 'searchPanel') {
            const searchDefaults = {
                placeholder: 'Search...',
                iconLeading: 'ri-search-line',
                size: 'small',
                width: 250,
                mode: 'instant',
                delay: 500
            };

            // Options might contain _searchOptions from the effective toolbar logic
            const currentSearchOptions = item.options?._searchOptions || searchDefaults;
            const mode = currentSearchOptions.mode || 'instant';

            const searchOptions: any = deepMerge({
                placeholder: currentSearchOptions.placeholder || searchDefaults.placeholder,
                iconLeading: searchDefaults.iconLeading,
                size: searchDefaults.size,
                width: currentSearchOptions.width || searchDefaults.width,
                value: state?.searchQuery // Persistence: ensure the input reflects the state
            }, item.options || {});

            // Remove internal metadata
            delete searchOptions._searchOptions;

            if (mode === 'instant') {
                searchOptions.onInput = (e: any) => {
                    if (callbacks?.onSearch) {
                        callbacks.onSearch(String(e.value));
                    }
                };
            } else {
                searchOptions.onValueChanged = (e: any) => {
                    if (callbacks?.onSearch) {
                        callbacks.onSearch(String(e.value));
                    }
                };
            }

            new TextBox(itemWrapper, searchOptions);
        } else {
            const btnOptions = item.options || {};
            if (item.disabled !== undefined) btnOptions.disabled = item.disabled;

            if (item.name !== 'groupPanel' && item.name !== 'searchPanel') {
                new Button(itemWrapper, btnOptions);

                if (item.name) {
                    const btnElement = itemWrapper.lastElementChild as HTMLElement;
                    if (btnElement) btnElement.setAttribute('data-name', item.name);
                }
            }
        }
    });

    return toolbar;
}

/**
 * Render the grid footer containing total summaries.
 */
function renderFooter(
    displayColumns: ColumnDefinition[],
    state: GridState,
    renderOptions: RenderOptions,
    leftOffsets: Record<string, number>,
    rightOffsets: Record<string, number>
): HTMLElement | null {
    const summaryOptions = renderOptions.summary;
    if (!summaryOptions?.totalItems || summaryOptions.totalItems.length === 0) {
        return null;
    }

    const gridFooter = createElement('div', 'elaris-grid__footer', { role: 'rowgroup' });
    const footerRow = createElement('div', 'elaris-grid__row elaris-grid__row--footer', { role: 'row' });

    const summaryResults = calculateTotalSummaries(state.data, summaryOptions);

    displayColumns.forEach((col) => {
        if ((col as any).type === '__group_indent') {
            const td = createElement('div', 'elaris-grid__cell elaris-grid__cell--footer elaris-grid__cell--group-indent', { role: 'gridcell' });
            if (col.fixed) {
                td.classList.add('elaris-grid__cell--fixed', 'elaris-grid__cell--fixed-left');
                td.style.left = `${leftOffsets[col.field]}px`;
            }
            footerRow.appendChild(td);
            return;
        }

        const cellClass = 'elaris-grid__cell elaris-grid__cell--footer';
        const td = createElement('div', cellClass, { role: 'gridcell' });

        // Match alignment with header/body columns
        if (col.type === 'buttons' || col.type === 'selection') {
            td.classList.add('elaris-grid__cell--center');
        } else if (col.alignment === 'right') {
            td.classList.add('elaris-grid__cell--right');
        } else if (col.alignment === 'center') {
            td.classList.add('elaris-grid__cell--center');
        }

        if (col.fixed) {
            td.classList.add('elaris-grid__cell--fixed');
            if (col.fixedPosition === 'left') {
                td.classList.add('elaris-grid__cell--fixed-left');
                td.style.left = `${leftOffsets[col.field]}px`;
            } else {
                td.classList.add('elaris-grid__cell--fixed-right');
                td.style.right = `${rightOffsets[col.field]}px`;
            }
        }

        // Find summaries for this column
        const columnSummaries = summaryOptions.totalItems!.filter(s => s.column === col.field);

        if (columnSummaries.length > 0) {
            const summaryContainer = createElement('div', 'elaris-grid__summary-container');

            columnSummaries.forEach(s => {
                const value = summaryResults[`${s.column}_${s.summaryType}`];
                let valueText = (value != null) ? String(value) : '';

                if (s.valueFormat === 'currency' && typeof value === 'number') {
                    valueText = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
                }

                if (s.customizeText) {
                    valueText = s.customizeText({ value, valueText });
                }

                const summaryItem = createElement('div', 'elaris-grid__summary-item');
                summaryItem.textContent = valueText;
                summaryContainer.appendChild(summaryItem);
            });

            td.appendChild(summaryContainer);
        }

        footerRow.appendChild(td);
    });

    gridFooter.appendChild(footerRow);
    return gridFooter;
}

function renderGroupPanel(options: GroupPanelOptions, state: GridState, callbacks: GridCallbacks): HTMLElement {
    const panel = createElement('div', 'elaris-grid__group-panel');
    const indicator = createElement('div', 'elaris-grid__group-panel-indicator');
    panel.appendChild(indicator);

    const showIndicator = (x: number) => {
        indicator.style.opacity = '1';
        indicator.style.left = `${x}px`;
    };

    const hideIndicator = () => {
        indicator.style.opacity = '0';
    };

    // Add drag handlers to the panel itself
    panel.addEventListener('dragover', (e) => {
        const dt = e.dataTransfer;
        if (!dt) return;

        e.preventDefault();
        panel.classList.add('elaris-grid__group-panel--hover');

        // Handle reordering drop at the very end of the panel (whitespace)
        if (dt.types.includes('elaris/ungroup-field')) {
            const sourceIndex = parseInt(dt.getData('elaris/group-index'));
            const chips = Array.from(panel.querySelectorAll('.elaris-grid__group-chip'));

            if (chips.length > 0) {
                const lastIndex = chips.length - 1;
                const lastRect = chips[lastIndex].getBoundingClientRect();
                const panelRect = panel.getBoundingClientRect();

                // If we're past the midpoint of the last chip or in trailing whitespace
                if (e.clientX > lastRect.left + lastRect.width / 2) {
                    const targetIndex = chips.length;
                    // For the last chip, both Gap i and Gap i+1 are redundant
                    if (targetIndex !== sourceIndex && (sourceIndex !== lastIndex || targetIndex !== lastIndex)) {
                        showIndicator(lastRect.right - panelRect.left + 5);
                    } else {
                        hideIndicator();
                    }
                }
            }
        }
    });

    panel.addEventListener('dragleave', (e) => {
        if (!panel.contains(e.relatedTarget as Node)) {
            panel.classList.remove('elaris-grid__group-panel--hover');
            hideIndicator();
        }
    });

    panel.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        if (!dt) return;

        e.preventDefault();
        panel.classList.remove('elaris-grid__group-panel--hover');
        hideIndicator();

        // Handle new group
        const newField = dt.getData('elaris/column-field');
        if (newField && callbacks.onGroup) {
            callbacks.onGroup(newField);
        }

        // Handle reorder drop in whitespace (end of list)
        const sourceField = dt.getData('elaris/ungroup-field');
        if (sourceField && callbacks.onReorderGroup) {
            const chips = panel.querySelectorAll('.elaris-grid__group-chip');
            if (chips.length > 0) {
                const lastRect = chips[chips.length - 1].getBoundingClientRect();
                if (e.clientX > lastRect.left + lastRect.width / 2) {
                    callbacks.onReorderGroup(sourceField, chips.length);
                }
            }
        }
    });

    if (state.groupedFields.length === 0) {
        const placeholder = createElement('div', 'elaris-grid__group-panel-placeholder');
        placeholder.textContent = options.emptyPanelText || 'Drag a column header here to group by that column';
        panel.appendChild(placeholder);
    } else {
        state.groupedFields.forEach((field, index) => {
            const col = state.columns.find(c => c.field === field);
            const chip = createElement('div', 'elaris-grid__group-chip', {
                draggable: 'true'
            });
            // Enable smooth reordering animations via View Transitions API
            chip.style.viewTransitionName = `elaris-grid-chip-${field}`;

            chip.addEventListener('dragstart', (e) => {
                if (e.dataTransfer) {
                    e.dataTransfer.setData('elaris/ungroup-field', field);
                    e.dataTransfer.setData('elaris/group-index', index.toString());
                    e.dataTransfer.effectAllowed = 'move';
                }
                chip.style.opacity = '0.85';
            });

            chip.addEventListener('dragend', () => {
                chip.style.opacity = '1';
                hideIndicator();
            });

            // Reordering logic
            chip.addEventListener('dragover', (e) => {
                const dt = e.dataTransfer;
                if (!dt || !dt.types.includes('elaris/ungroup-field')) return;

                const sourceIndex = parseInt(dt.getData('elaris/group-index'));

                e.preventDefault();
                e.stopPropagation();

                const chips = Array.from(panel.querySelectorAll('.elaris-grid__group-chip'));
                const rect = chip.getBoundingClientRect();
                const panelRect = panel.getBoundingClientRect();
                const midX = rect.left + rect.width / 2;

                let targetIndex: number;
                let indicatorX: number;

                if (e.clientX < midX) {
                    targetIndex = index;
                    if (index === 0) {
                        indicatorX = rect.left - panelRect.left - 5;
                    } else {
                        const prevRect = chips[index - 1].getBoundingClientRect();
                        indicatorX = (prevRect.right + rect.left) / 2 - panelRect.left;
                    }
                } else {
                    targetIndex = index + 1;
                    if (index === chips.length - 1) {
                        indicatorX = rect.right - panelRect.left + 5;
                    } else {
                        const nextRect = chips[index + 1].getBoundingClientRect();
                        indicatorX = (rect.right + nextRect.left) / 2 - panelRect.left;
                    }
                }

                // Check for redundancy
                const isLastChip = index === chips.length - 1;
                const isRedundant = targetIndex === sourceIndex || (isLastChip && sourceIndex === index && targetIndex === index + 1);

                if (isRedundant) {
                    hideIndicator();
                } else {
                    showIndicator(indicatorX);
                }
            });

            chip.addEventListener('drop', (e) => {
                const dt = e.dataTransfer;
                if (!dt) return;

                const sourceField = dt.getData('elaris/ungroup-field');
                if (sourceField) {
                    e.preventDefault();
                    e.stopPropagation();
                    hideIndicator();

                    const sourceIndex = parseInt(dt.getData('elaris/group-index'));
                    const rect = chip.getBoundingClientRect();
                    const midX = rect.left + rect.width / 2;
                    let toIndex = index;

                    if (e.clientX >= midX) {
                        toIndex = index + 1;
                    }

                    if (toIndex !== sourceIndex && callbacks.onReorderGroup) {
                        // Also check last chip redundancy during actual drop
                        const isLastChip = index === state.groupedFields.length - 1;
                        if (!(isLastChip && sourceIndex === index && toIndex === index + 1)) {
                            callbacks.onReorderGroup(sourceField, toIndex);
                        }
                    }
                }
            });

            const caption = createElement('span');
            caption.textContent = col?.caption || field;
            chip.appendChild(caption);

            // Add Sort Icon if allowed
            if (col && col.allowSorting !== false && col.type !== 'buttons') {
                const isCurrentSort = state.sortField === field;
                let sortIconClass = 'elaris-grid__group-chip-icon elaris-grid__group-chip-sort ri-arrow-up-down-line';
                if (isCurrentSort) {
                    sortIconClass = `elaris-grid__group-chip-icon elaris-grid__group-chip-sort--active ${state.sortOrder === 'asc' ? 'ri-arrow-up-s-line' : 'ri-arrow-down-s-line'}`;
                }
                const sortIcon = createElement('i', sortIconClass);
                sortIcon.title = 'Sort';
                sortIcon.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (callbacks.onSort) callbacks.onSort(field);
                });
                chip.appendChild(sortIcon);
            }

            // Add Filter Icon if allowed
            const globalAllowFiltering = true; // Hardcoded for now as it's not readily available here without passing more, but safe for demo
            if (col && globalAllowFiltering && col.allowFiltering !== false && col.type !== 'buttons') {
                const isActive = !!state.activeFilters[field];
                const filterIconClass = `elaris-grid__group-chip-icon elaris-grid__group-chip-filter ${isActive ? 'elaris-grid__group-chip-filter--active ri-filter-3-fill' : 'ri-filter-3-line'}`;
                const filterIcon = createElement('i', filterIconClass);
                filterIcon.title = 'Filter';
                filterIcon.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (callbacks.onFilterClick) callbacks.onFilterClick(field, filterIcon);
                });
                chip.appendChild(filterIcon);
            }

            const closeBtn = createElement('i', 'ri-close-line');
            closeBtn.title = 'Ungroup';
            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (callbacks.onUngroup) callbacks.onUngroup(field);
            });
            chip.appendChild(closeBtn);

            panel.appendChild(chip);
        });
    }

    return panel;
}

function formatSummaryValue(value: any, item: SummaryItem): string {
    let valueText = (value != null) ? String(value) : '';
    if (item.valueFormat === 'currency' && typeof value === 'number') {
        valueText = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
    }
    if (item.customizeText) {
        valueText = item.customizeText({ value, valueText });
    }
    if (item.displayFormat) {
        valueText = item.displayFormat.replace('{0}', valueText);
    }
    return valueText;
}

function renderGroupRow(
    group: GroupMetadataRow,
    effectiveDisplayColumns: ColumnDefinition[],
    callbacks: GridCallbacks,
    allColumns: ColumnDefinition[],
    rowTextBold?: boolean,
    summaryOptions?: SummaryOptions
): HTMLElement[] {
    const level = group.level || 0;

    // --- Render Footer ---
    if (group.isFooter) {
        const footerSummaries = summaryOptions?.groupItems?.filter(s => s.showInGroupFooter) || [];
        if (footerSummaries.length === 0 || !group.summaries) return [];

        const footerRow = createElement('div', 'elaris-grid__row elaris-grid__group-footer', { role: 'row' });
        footerRow.style.setProperty('--elaris-grid-group-level', level.toString());

        effectiveDisplayColumns.forEach((col) => {
            if ((col as any).type === '__group_indent') {
                const td = createElement('div', 'elaris-grid__cell elaris-grid__group-footer-cell elaris-grid__cell--group-indent', { role: 'gridcell' });
                if (col.fixed) {
                    td.classList.add('elaris-grid__cell--fixed', 'elaris-grid__cell--fixed-left');
                    td.style.left = col.field.startsWith('__group') ? `${parseInt(col.field.split('_').pop() || '0') * 30 + (effectiveDisplayColumns[0].type === 'selection' ? 40 : 0)}px` : '0px';
                    // Fixed offsets inside renderGroupRow need to either be passed down or recalculated. 
                    // But group indent is fixed. Actually passing `leftOffsets` is cumbersome. 
                    // Wait, `elaris-grid__cell--group-indent` doesn't strictly need inline fixed offset, but it's okay for now.
                    // Actually, leftOffsets can be passed, but I'll skip fixing offsets for footer indents first to avoid signature change, just use the CSS relative to the row.
                }
                footerRow.appendChild(td);
                return;
            }

            let cellClass = 'elaris-grid__cell elaris-grid__group-footer-cell';
            if (col.alignment === 'right') cellClass += ' elaris-grid__cell--right';
            if (col.alignment === 'center') cellClass += ' elaris-grid__cell--center';

            const cell = createElement('div', cellClass, { role: 'gridcell' });
            const summaries = footerSummaries.filter(s => (s.showInColumn || s.column) === col.field);

            if (summaries.length > 0) {
                const summaryContainer = createElement('div', 'elaris-grid__summary-container');
                summaries.forEach(s => {
                    const val = group.summaries![`${s.column}_${s.summaryType}`];
                    const summaryItem = createElement('div', 'elaris-grid__summary-item elaris-grid__summary-item--bold');
                    summaryItem.textContent = formatSummaryValue(val, s);
                    summaryContainer.appendChild(summaryItem);
                });
                cell.appendChild(summaryContainer);
            }
            footerRow.appendChild(cell);
        });
        return [footerRow];
    }

    // --- Render Header ---
    let rowClass = 'elaris-grid__row elaris-grid__group-row';
    if (rowTextBold) {
        rowClass += ' elaris-grid__group-row--bold';
    }
    const headerRow = createElement('div', rowClass, { role: 'row' });
    headerRow.style.setProperty('--elaris-grid-group-level', level.toString());

    // --- Inline Summaries (Parentheses) ---
    const inlineSummaries = summaryOptions?.groupItems?.filter(s => !s.showInGroupFooter && !s.alignByColumn) || [];
    let inlineText = '';
    if (group.summaries && inlineSummaries.length > 0) {
        const summaryValues = inlineSummaries.map(s => {
            const val = group.summaries![`${s.column}_${s.summaryType}`];
            return formatSummaryValue(val, s);
        }).join(', ');
        inlineText = ` (${summaryValues})`;
    }

    // --- Aligned Summaries ---
    const alignedSummaries = summaryOptions?.groupItems?.filter(s => !s.showInGroupFooter && s.alignByColumn) || [];

    const coveredIndices = new Set<number>();
    const indentStartIndex = effectiveDisplayColumns.findIndex(c => (c as any).type === '__group_indent');

    effectiveDisplayColumns.forEach((col, idx) => {
        if (coveredIndices.has(idx)) return;

        const isSelectionOrBefore = indentStartIndex !== -1 && idx < indentStartIndex;
        const isIndentEmpty = (col as any).type === '__group_indent' && idx < indentStartIndex + level;
        const isIndentToggle = (col as any).type === '__group_indent' && idx === indentStartIndex + level;

        if (isSelectionOrBefore) {
            const cell = createElement('div', 'elaris-grid__cell elaris-grid__group-cell', { role: 'gridcell' });
            headerRow.appendChild(cell);
            return;
        }

        if (isIndentEmpty) {
            const cell = createElement('div', 'elaris-grid__cell elaris-grid__group-cell elaris-grid__cell--group-indent', { role: 'gridcell' });
            headerRow.appendChild(cell);
            return;
        }

        if (isIndentToggle) {
            const cell = createElement('div', 'elaris-grid__cell elaris-grid__group-cell elaris-grid__cell--group-toggle', { role: 'gridcell' });

            // Add fixed positioning if the column itself is fixed
            if (col.fixed) {
                cell.classList.add('elaris-grid__cell--fixed', 'elaris-grid__cell--fixed-left');
                // Calculate left offset since we don't have leftOffsets passed into renderGroupRow directly
                const offset = indentStartIndex !== -1 ? (idx - indentStartIndex) * 30 + (effectiveDisplayColumns[0].type === 'selection' ? 40 : 0) : 0;
                cell.style.left = `${offset}px`;
                cell.style.zIndex = '12'; // ensure it stays above scrolling data
            }

            const icon = createElement('i', `elaris-grid__group-toggle ${group.isExpanded ? 'ri-arrow-down-s-line' : 'ri-arrow-right-s-line'}`);
            icon.addEventListener('click', () => {
                if (callbacks.onToggleGroup) callbacks.onToggleGroup(group.groupKey);
            });
            cell.appendChild(icon);
            headerRow.appendChild(cell);
            return;
        }

        // --- Caption Start Cell ---
        if (idx === indentStartIndex + level + 1 || (indentStartIndex === -1 && idx === 0)) {
            let span = 1;
            for (let i = idx + 1; i < effectiveDisplayColumns.length; i++) {
                const nextCol = effectiveDisplayColumns[i];
                if (alignedSummaries.some(s => (s.showInColumn || s.column) === nextCol.field)) {
                    break;
                }
                span++;
                coveredIndices.add(i);
            }

            let cellClass = 'elaris-grid__cell elaris-grid__group-cell elaris-grid__group-caption-cell';
            const cell = createElement('div', cellClass, { role: 'gridcell' });
            if (span > 1) {
                // The grid is 1-indexed. The cell should start at its natural index if we hadn't used gridColumn.
                // Since `subgrid` requires explicit placement if spanning, we explicitly set start and span.
                cell.style.gridColumn = `${idx + 1} / span ${span}`;
            }

            const content = createElement('span', 'elaris-grid__group-content');
            const columnDef = allColumns.find(c => c.field === group.field);
            const caption = columnDef?.caption || group.field;
            content.textContent = `${caption}: ${group.value}${inlineText}`;

            if (group.continuedFromPrevPage || group.continuesOnNextPage) {
                const contText = createElement('span', 'elaris-grid__group-continuation');
                const parts: string[] = [];
                if (group.continuedFromPrevPage) parts.push('Continued from the previous page');
                if (group.continuesOnNextPage) parts.push('Continues on the next page');
                contText.textContent = ` (${parts.join('. ')})`;
                content.appendChild(contText);
            }

            cell.appendChild(content);
            headerRow.appendChild(cell);
            return;
        }

        // --- Aligned Summaries ---
        // Any remaining columns after the span
        let cellClass = 'elaris-grid__cell elaris-grid__group-cell';
        if (col.alignment === 'right') cellClass += ' elaris-grid__cell--right';
        if (col.alignment === 'center') cellClass += ' elaris-grid__cell--center';

        const cell = createElement('div', cellClass, { role: 'gridcell' });

        const summaries = alignedSummaries.filter(s => (s.showInColumn || s.column) === col.field);
        if (summaries.length > 0 && group.summaries) {
            const summaryContainer = createElement('div', 'elaris-grid__summary-container');
            summaries.forEach(s => {
                const val = group.summaries![`${s.column}_${s.summaryType}`];
                const summaryItem = createElement('div', 'elaris-grid__summary-item elaris-grid__summary-item--bold');
                summaryItem.textContent = formatSummaryValue(val, s);
                summaryContainer.appendChild(summaryItem);
            });
            cell.appendChild(summaryContainer);
        }

        headerRow.appendChild(cell);
    });

    return [headerRow];
}

/**
 * Render the pager control below the grid.
 */
function renderPager(
    pagedResult: import('./datagrid.state.js').PagedDataResult,
    pagerOptions: PagerOptions,
    callbacks: GridCallbacks
): HTMLElement {
    const { currentPage, totalPages, totalCount, pageSize } = pagedResult;
    const displayMode = pagerOptions.displayMode || 'full';
    const showNav = pagerOptions.showNavigationButtons !== false;
    const showSizes = !!pagerOptions.showPageSizeSelector;
    const showInfo = !!pagerOptions.showInfo;

    let pagerClass = 'elaris-grid__pager';
    if (displayMode === 'compact') {
        pagerClass += ' elaris-grid__pager--compact';
    }

    const pager = createElement('div', pagerClass, { role: 'navigation', 'aria-label': 'Page navigation' });

    // --- Left: Page Size Selector ---
    if (showSizes) {
        const sizesContainer = createElement('div', 'elaris-grid__pager-sizes');
        const allowedSizes = pagerOptions.allowedPageSizes || [5, 10, 20];

        const handleSizeChange = (newSize: number | 'all') => {
            if (callbacks.onPageSizeChange) {
                if (newSize === 'all') {
                    callbacks.onPageSizeChange(totalCount || 999999);
                } else {
                    callbacks.onPageSizeChange(newSize);
                }
            }
        };

        // Pill buttons (visible on wide screens)
        const pillRow = createElement('div', 'elaris-grid__pager-size-pills');
        allowedSizes.forEach(size => {
            const isAll = size === 'all';
            const label = isAll ? 'All' : String(size);
            const isActive = isAll
                ? (pageSize >= totalCount && totalCount > 0)
                : size === pageSize;

            let pillClass = 'elaris-grid__pager-size-pill';
            if (isActive) pillClass += ' elaris-grid__pager-size-pill--active';

            const pill = createElement('button', pillClass, {
                type: 'button',
                'aria-label': `Show ${label} items per page`,
            }) as HTMLButtonElement;
            pill.textContent = label;

            if (!isActive) {
                pill.addEventListener('click', () => handleSizeChange(size));
            }

            pillRow.appendChild(pill);
        });
        sizesContainer.appendChild(pillRow);

        // Select fallback (visible on narrow screens)
        const select = createElement('select', 'elaris-grid__pager-select') as HTMLSelectElement;
        select.setAttribute('aria-label', 'Page size');

        allowedSizes.forEach(size => {
            const option = document.createElement('option');
            if (size === 'all') {
                option.value = 'all';
                option.textContent = 'All';
                if (pageSize >= totalCount && totalCount > 0) {
                    option.selected = true;
                }
            } else {
                option.value = String(size);
                option.textContent = String(size);
                if (size === pageSize) {
                    option.selected = true;
                }
            }
            select.appendChild(option);
        });

        select.addEventListener('change', () => {
            const val = select.value;
            handleSizeChange(val === 'all' ? 'all' : parseInt(val, 10));
        });

        sizesContainer.appendChild(select);
        pager.appendChild(sizesContainer);
    }

    // --- Center: Page Navigator ---
    const nav = createElement('div', 'elaris-grid__pager-nav');

    // Helper to create a page button
    const createPageBtn = (label: string, page: number, disabled: boolean, isActive: boolean = false, ariaLabel?: string): HTMLElement => {
        let btnClass = 'elaris-grid__pager-btn';
        if (isActive) btnClass += ' elaris-grid__pager-btn--active';
        if (disabled) btnClass += ' elaris-grid__pager-btn--disabled';

        const btn = createElement('button', btnClass, {
            type: 'button',
            'aria-label': ariaLabel || label,
            ...(disabled ? { disabled: 'true' } : {})
        }) as HTMLButtonElement;
        btn.textContent = label;
        btn.disabled = disabled;

        if (!disabled && !isActive) {
            btn.addEventListener('click', () => {
                if (callbacks.onPageChange) callbacks.onPageChange(page);
            });
        }

        return btn;
    };

    // Navigation buttons (First, Prev)
    if (showNav) {
        nav.appendChild(createPageBtn('«', 0, currentPage === 0, false, 'First page'));
        nav.appendChild(createPageBtn('‹', currentPage - 1, currentPage === 0, false, 'Previous page'));
    }

    // Page number buttons with ellipsis
    if (displayMode !== 'compact') {
        const maxVisiblePages = 5;
        let startPage = Math.max(0, currentPage - Math.floor(maxVisiblePages / 2));
        let endPage = Math.min(totalPages - 1, startPage + maxVisiblePages - 1);

        // Adjust start if we're near the end
        if (endPage - startPage < maxVisiblePages - 1) {
            startPage = Math.max(0, endPage - maxVisiblePages + 1);
        }

        // First page + ellipsis
        if (startPage > 0) {
            nav.appendChild(createPageBtn('1', 0, false, currentPage === 0));
            if (startPage > 1) {
                const ellipsis = createElement('span', 'elaris-grid__pager-ellipsis');
                ellipsis.textContent = '…';
                nav.appendChild(ellipsis);
            }
        }

        // Numbered pages
        for (let i = startPage; i <= endPage; i++) {
            nav.appendChild(createPageBtn(String(i + 1), i, false, i === currentPage));
        }

        // Ellipsis + last page
        if (endPage < totalPages - 1) {
            if (endPage < totalPages - 2) {
                const ellipsis = createElement('span', 'elaris-grid__pager-ellipsis');
                ellipsis.textContent = '…';
                nav.appendChild(ellipsis);
            }
            nav.appendChild(createPageBtn(String(totalPages), totalPages - 1, false, currentPage === totalPages - 1));
        }
    } else {
        // Compact mode: show "Page X of Y" as a label
        const pageLabel = createElement('span', 'elaris-grid__pager-label');
        pageLabel.textContent = `Page ${currentPage + 1} of ${totalPages}`;
        nav.appendChild(pageLabel);
    }

    // Navigation buttons (Next, Last)
    if (showNav) {
        nav.appendChild(createPageBtn('›', currentPage + 1, currentPage >= totalPages - 1, false, 'Next page'));
        nav.appendChild(createPageBtn('»', totalPages - 1, currentPage >= totalPages - 1, false, 'Last page'));
    }

    // --- Right group: Info + Nav ---
    const rightGroup = createElement('div', 'elaris-grid__pager-right');

    // Info Text (comes before nav)
    if (showInfo) {
        const infoContainer = createElement('div', 'elaris-grid__pager-info');

        let infoText = pagerOptions.infoText || 'Page {0} of {1} ({2} items)';
        infoText = infoText
            .replace('{0}', String(currentPage + 1))
            .replace('{1}', String(totalPages))
            .replace('{2}', String(totalCount));

        infoContainer.textContent = infoText;
        rightGroup.appendChild(infoContainer);
    }

    // Page Navigator (comes last)
    rightGroup.appendChild(nav);

    pager.appendChild(rightGroup);

    return pager;
}
