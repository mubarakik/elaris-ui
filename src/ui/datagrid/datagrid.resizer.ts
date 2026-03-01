/**
 * Elaris UI — DataGrid Column Resizer
 *
 * Handles mouse-driven column resizing via drag handles placed on header cells.
 * This module is self-contained: it attaches event listeners to the document
 * during a drag and cleans up on mouseup.
 *
 * Design decisions:
 *  - Drag is tracked on `document` (not the handle) so the mouse can leave
 *    the grid during resize without breaking the interaction.
 *  - A visual guide line is shown during drag for clear feedback.
 *  - Column widths are stored in GridState.columnWidths and persisted across
 *    re-renders via the DataGrid class.
 */

import { createElement } from '../../core/utils.js';
import type { ColumnDefinition } from './datagrid.state.js';

/** Callback invoked when a column is resized. */
export type OnResizeCallback = (field: string, width: number) => void;

/** Minimum column width in pixels to prevent collapsing. */
const MIN_COLUMN_WIDTH = 40;

/**
 * Attach resize handles to all header cells inside the given thead element.
 *
 * @param thead      - The <thead> element containing header cells
 * @param columns    - Column definitions (used to map index → field)
 * @param onResize   - Callback fired with (field, newWidth) when drag ends
 */
export function attachResizeHandles(
    gridHeader: HTMLElement,
    columns: ColumnDefinition[],
    onResize: OnResizeCallback
): void {
    const headerCells = gridHeader.querySelectorAll<HTMLElement>('.elaris-grid__cell--header');

    headerCells.forEach((th, index) => {
        const col = columns[index];
        if (!col || col.allowResizing === false) return;

        // Create the drag handle element (thin vertical bar on the right edge)
        const handle = createElement('div', 'elaris-grid__resize-handle');
        th.appendChild(handle);

        // Prevent the handle click from triggering sort
        handle.addEventListener('click', (e) => {
            e.stopPropagation();
        });

        // --- Drag logic ---
        handle.addEventListener('mousedown', (e: MouseEvent) => {
            e.preventDefault();
            e.stopPropagation();

            const startX = e.clientX;
            const startWidth = th.offsetWidth;

            // Add a class to the grid for cursor override during drag
            const grid = gridHeader.closest('.elaris-grid');
            if (grid) {
                grid.classList.add('elaris-grid--resizing');
            }

            const onMouseMove = (moveEvent: MouseEvent) => {
                const delta = moveEvent.clientX - startX;
                const newWidth = Math.max(MIN_COLUMN_WIDTH, startWidth + delta);

                const gridTable = gridHeader.closest<HTMLElement>('.elaris-grid__table');
                if (gridTable) {
                    // Update the grid-template variable for live feedback across all rows
                    // Use a regex to split by spaces but NOT spaces inside parentheses (like minmax)
                    const templateStr = gridTable.style.getPropertyValue('--elaris-grid-columns');
                    const currentTemplate = templateStr.split(/\s+(?![^(]*\))/);

                    if (currentTemplate.length > index) {
                        currentTemplate[index] = `${newWidth}px`;
                        gridTable.style.setProperty('--elaris-grid-columns', currentTemplate.join(' '));
                    }
                }

                // Sync ALL footer cell widths from the header — resizing one column
                // with fr units may redistribute widths across all columns
                const gridWrapper = gridHeader.closest<HTMLElement>('.elaris-grid');
                if (gridWrapper) {
                    const allHeaderCells = gridHeader.querySelectorAll<HTMLElement>('.elaris-grid__cell--header');
                    const footerCells = gridWrapper.querySelectorAll<HTMLElement>('.elaris-grid__cell--footer');
                    const count = Math.min(allHeaderCells.length, footerCells.length);
                    for (let ci = 0; ci < count; ci++) {
                        const w = allHeaderCells[ci].getBoundingClientRect().width;
                        if (w > 0) {
                            footerCells[ci].style.width = `${w}px`;
                            footerCells[ci].style.minWidth = `${w}px`;
                            footerCells[ci].style.maxWidth = `${w}px`;
                        }
                    }
                }
            };

            const onMouseUp = (upEvent: MouseEvent) => {
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);

                if (grid) {
                    grid.classList.remove('elaris-grid--resizing');
                }

                // Calculate final width and notify
                const finalDelta = upEvent.clientX - startX;
                const finalWidth = Math.max(MIN_COLUMN_WIDTH, startWidth + finalDelta);
                onResize(col.field, finalWidth);
            };

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        });
    });
}

/**
 * Apply stored column widths to the rendered table cells.
 *
 * @param container    - The grid container element
 * @param columns      - Column definitions (for field → index mapping)
 * @param columnWidths - Map of field → width in pixels
 */
export function applyColumnWidths(
    container: HTMLElement,
    columns: ColumnDefinition[],
    columnWidths: Record<string, number>
): void {
    const gridTable = container.querySelector<HTMLElement>('.elaris-grid__table');
    if (!gridTable) return;

    // Build the grid template string from stored widths
    const gridTemplate = columns.map(col => {
        if ((col as any).type === '__group_indent') return '30px';

        const w = columnWidths[col.field] || col.width;
        if (w) {
            return typeof w === 'number' ? `${w}px` : w;
        }
        // Special columns should be tight if no width is set
        if (col.type === 'buttons' || col.type === 'selection') {
            return 'max-content';
        }
        return '1fr';
    }).join(' ');

    gridTable.style.setProperty('--elaris-grid-columns', gridTemplate);
}
