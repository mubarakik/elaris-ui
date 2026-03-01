/**
 * Elaris UI — DataGrid State Manager
 *
 * Pure-function state management for the DataGrid. All state mutations go
 * through this module, making the data flow predictable and testable.
 *
 * Why separate state from rendering?
 *  - Keeps rendering logic free of data concerns.
 *  - Makes sorting/filtering composable — we can chain operations.
 *  - Simplifies future features like pagination, filtering, grouping.
 */

// =============================================================================
//  Public Types — exported for consumers and other modules
// =============================================================================

import type { ButtonType } from '../button/button.renderer.js';

/** Sort direction. */
export type SortOrder = 'asc' | 'desc';

/** Mode for searching within the header filter list. */
export type CollectionSearchMode = 'startsWith' | 'contains';

/** Configuration for the column header filter search. */
export interface HeaderFilterSearchOptions {
    /** Whether search is enabled in the filter list (default: true) */
    enabled?: boolean;
    /** Search mode: 'startsWith' or 'contains' (default: 'contains') */
    mode?: CollectionSearchMode;
}

/** Configuration for the column header filter. */
export interface HeaderFilterOptions {
    /** Whether the filter is visible/enabled (default: true) */
    visible?: boolean;
    /** Whether to show a 'Select All' checkbox (default: true) */
    allowSelectAll?: boolean;
    /** Search configuration within the filter list */
    search?: HeaderFilterSearchOptions;
}

/** Search execution modes. */
export type SearchMode = 'instant' | 'onEnter';

/** Configuration for the global search. */
export interface SearchOptions {
    /** Whether search is enabled/visible (default: false) */
    enabled?: boolean;
    /** Search execution mode (default: 'instant') */
    mode?: SearchMode;
    /** Delay in milliseconds for instant search (default: 500) */
    delay?: number;
    /** Placeholder text (default: 'Search...') */
    placeholder?: string;
    /** Width of the search input (default: 250) */
    width?: number | string;
}

/** Configuration for an action button in a command column. */
export interface GridCommandButton {
    /** Display text for the button */
    text?: string;
    /** Remix Icon class (e.g., 'ri-add-line') */
    icon?: string;
    /** Tooltip/hint text */
    hint?: string;
    /** Whether the button is visible. Can be a boolean or a function based on row data. */
    visible?: boolean | ((e: { row: RowData }) => boolean);
    /** Click handler — receive row data and original event */
    onClick?: (e: { row: RowData; event: MouseEvent }) => void;
    /** Optional styling variant (defaults to 'text-primary' for command buttons) */
    type?: ButtonType;
}

/** Column definition provided by the user. */
export interface ColumnDefinition {
    /** Property key in row data objects */
    field: string;
    /** Display header text (falls back to `field` if omitted) */
    caption?: string;
    /** Column type: 'data', 'buttons' for actions, or 'selection' for checkboxes (default: 'data') */
    type?: 'data' | 'buttons' | 'selection';
    /** Array of buttons for 'buttons' type columns */
    buttons?: GridCommandButton[];
    /** Whether this column is pinned to the side (default: false) */
    fixed?: boolean;
    /** Position for fixed columns (default: 'right') */
    fixedPosition?: 'left' | 'right';
    /** Whether this column supports sorting (default: true) */
    allowSorting?: boolean;
    /** Whether this column supports filtering (default: true) */
    allowFiltering?: boolean;
    /** Initial width in pixels (optional — auto-sized if omitted) */
    width?: string | number;
    /** Configuration for header filtering */
    headerFilter?: HeaderFilterOptions;
    /** Whether this column supports grouping (default: true) */
    allowGrouping?: boolean;
    /** Whether this column can be resized interactively (default: true) */
    allowResizing?: boolean;
    /** Text alignment in cells (default: 'left') */
    alignment?: 'left' | 'center' | 'right';
}

/** A single row of data — flexible key-value record. */
export type RowData = Record<string, unknown>;

/** Configuration for the column resizing feature. */
export interface ColumnResizingOptions {
    /** Enable or disable column resizing (default: false) */
    enabled: boolean;
}

/** Configuration for word wrap behavior. */
export interface WordWrapOptions {
    /** When false, text is truncated with ellipsis (default: true) */
    enabled: boolean;
}

/** Configuration for row alternation (striped rows). */
export interface RowAlternationOptions {
    /** Enable or disable alternating row background colors (default: true) */
    enabled: boolean;
}

/** Configuration for the column grouping feature. */
export interface GroupingOptions {
    /** Enable or disable grouping (default: false) */
    enabled?: boolean;
    /** Whether to automatically expand all groups (default: false) */
    autoExpandAll?: boolean;
    /** Whether group row text should be bold (default: false) */
    rowTextBold?: boolean;
}

/** Configuration for the group panel. */
export interface GroupPanelOptions {
    /** Whether the group panel is visible (default: false) */
    visible?: boolean;
    /** Placeholder text when no columns are grouped */
    emptyPanelText?: string;
}

/** Configuration for row selection. */
export interface SelectionOptions {
    /** Enable or disable row selection (default: false) */
    enabled: boolean;
    /** Selection mode: 'single', 'multiple', or 'none' (default: 'none') */
    mode?: 'single' | 'multiple' | 'none';
}

/** Configuration for row hover state. */
export interface HoverStateOptions {
    /** Enable or disable hover highlighting on rows (default: true) */
    enabled: boolean;
}

/** Configuration for focused row behavior. */
export interface FocusedRowOptions {
    /** Enable or disable row focusing (default: false) */
    enabled: boolean;
}

/** Configuration for an individual toolbar item. */
export interface ToolbarItem {
    /** Unique name for identifying built-in or custom items */
    name?: string;
    /** Widget type: 'button' | 'separator' | 'spacer' | 'search' | 'groupPanel' (default: 'button') */
    widget?: 'button' | 'separator' | 'spacer' | 'search' | 'groupPanel';
    /** Position in the toolbar (default: 'after' / right) */
    location?: 'before' | 'center' | 'after';
    /** Options for the item (full button options if widget is 'button') */
    options?: any;
    /** Whether the item is visible (default: true) */
    visible?: boolean;
    /** Whether the item is disabled (default: false) */
    disabled?: boolean;
}

/** Configuration for the grid toolbar. */
export interface ToolbarOptions {
    /** List of toolbar items */
    items?: ToolbarItem[];
}

/** Types of total summaries. */
export type SummaryType = 'sum' | 'count' | 'min' | 'max' | 'avg';

/** Configuration for a single summary item. */
export interface SummaryItem {
    /** The column field to summarize. */
    column: string;
    /** The aggregate function to apply. */
    summaryType: SummaryType;
    /** Optional display text formatter. */
    customizeText?: (e: { value: any; valueText: string }) => string;
    /** Format name (e.g., 'currency', 'percent', 'decimal'). */
    valueFormat?: string;
    /** Optional display text format (e.g., '{0} items'). */
    displayFormat?: string;
    /** Whether to show this summary in the group footer (default: false). */
    showInGroupFooter?: boolean;
    /** Whether to align this summary by column (default: false). */
    alignByColumn?: boolean;
    /** The column to show the summary in if alignByColumn or showInGroupFooter is true. */
    showInColumn?: string;
}

/** Configuration for sorting groups by summary values. */
export interface SortByGroupSummaryInfo {
    /** The summary item field/column whose values are used to sort. */
    summaryItem?: string | number;
    /** The field of the group to sort. If omitted, applies to the first grouping level. */
    groupColumn?: string;
    /** Sort direction. */
    sortOrder?: SortOrder;
}

/** Configuration for total and group summaries. */
export interface SummaryOptions {
    /** Summaries displayed in the grid footer. */
    totalItems?: SummaryItem[];
    /** Summaries displayed in group rows or footers. */
    groupItems?: SummaryItem[];
}

/** Configuration for paging behavior. */
export interface PagingOptions {
    /** Whether paging is enabled (default: false) */
    enabled?: boolean;
    /** Number of rows per page (default: 10) */
    pageSize?: number;
}

/** Configuration for the pager UI control. */
export interface PagerOptions {
    /** Whether the pager is visible (default: true when paging is enabled) */
    visible?: boolean;
    /** Allowed page sizes for the selector (e.g., [5, 10, 20, 'all']) */
    allowedPageSizes?: (number | 'all')[];
    /** Whether to show the page size selector (default: false) */
    showPageSizeSelector?: boolean;
    /** Whether to show info text like "Page 1 of 10" (default: false) */
    showInfo?: boolean;
    /** Whether to show prev/next navigation buttons (default: true) */
    showNavigationButtons?: boolean;
    /** Custom info text template. Use {0}=currentPage, {1}=totalPages, {2}=totalCount (default: "Page {0} of {1} ({2} items)") */
    infoText?: string;
    /** Display mode: 'full', 'compact', or 'adaptive' (default: 'full') */
    displayMode?: 'full' | 'compact' | 'adaptive';
}

/** Configuration for scrolling behavior. */
export interface ScrollingOptions {
    /** Scrolling mode: 'standard' renders all rows, 'virtual' renders only visible rows (default: 'standard') */
    mode?: 'standard' | 'virtual';
    /** Fixed row height in px for virtual scrolling calculations (default: 40) */
    rowHeight?: number;
    /** Number of extra rows to render above/below the viewport as buffer (default: 5) */
    overscanCount?: number;
}

/** Options bag passed to the DataGrid constructor. */
export interface DataGridOptions {
    columns: ColumnDefinition[];
    dataSource: RowData[];
    /** Global sorting control (default: true) */
    allowSorting?: boolean;
    /** Global filtering control (default: true) */
    allowFiltering?: boolean;
    /** Column resizing configuration */
    columnResizing?: ColumnResizingOptions;
    /** Word wrap configuration */
    wordWrap?: WordWrapOptions;
    /** Whether to show vertical lines between columns (default: false) */
    showColumnLines?: boolean;
    /** Whether columns should automatically adjust width (default: false) */
    columnAutoWidth?: boolean;
    /** Row alternation configuration */
    rowAlternation?: RowAlternationOptions;
    /** Row selection configuration */
    selection?: SelectionOptions;
    /** Row hover state configuration */
    hoverState?: HoverStateOptions;
    /** Focused row configuration */
    focusedRow?: FocusedRowOptions;
    /** The column that uniquely identifies each row (default: 'id') */
    keyExpr?: string;
    /** Whether to show the outer grid border (default: true) */
    showBorders?: boolean;
    /** Custom text to show when no data is available (default: "No data to display.") */
    noDataText?: string;
    /** Toolbar configuration */
    toolbar?: ToolbarOptions;
    /** Grouping configuration */
    grouping?: GroupingOptions;
    /** Group panel configuration (top area where columns are dragged) */
    groupPanel?: GroupPanelOptions;
    /** Search configuration (toolbar search) */
    search?: SearchOptions;
    /** Summary configuration (footer aggregations) */
    summary?: SummaryOptions;
    /** Configuration for sorting groups by summary values. */
    sortByGroupSummaryInfo?: SortByGroupSummaryInfo[];
    /** Paging configuration */
    paging?: PagingOptions;
    /** Pager configuration */
    pager?: PagerOptions;
    /** Fixed height of the grid (e.g., 400, '50vh'). Enables vertical scrolling. */
    height?: number | string;
    /** Maximum height of the grid (e.g., 500, '80vh'). Enables vertical scrolling when exceeded. */
    maxHeight?: number | string;
    /** Scrolling configuration */
    scrolling?: ScrollingOptions;
}

/** Internal state object managed by the state module. */
export interface GridState {
    /** Original data (never mutated — kept for reset/reload) */
    originalData: RowData[];
    /** Working copy that reflects current sort/filter */
    data: RowData[];
    /** Column definitions */
    columns: ColumnDefinition[];
    /** Currently sorted field name, or null */
    sortField: string | null;
    /** Current sort direction. */
    sortOrder: SortOrder | null;
    /** Runtime column widths keyed by field name (updated by resizer) */
    columnWidths: Record<string, number>;
    /** Actively applied filters: field name -> set of selected values */
    activeFilters: Record<string, Set<any>>;
    /** Set of selected row keys */
    selectedRowKeys: Set<any>;
    /** Key of the currently focused row */
    focusedRowKey: any | null;
    /** List of fields to group by in order */
    groupedFields: string[];
    /** Set of expanded group keys */
    expandedGroups: Set<string>;
    /** Whether all groups should be expanded by default */
    autoExpandAll: boolean;
    /** Global search query */
    searchQuery: string;
    /** Current page index (0-based) */
    currentPage: number;
    /** Current page size */
    pageSize: number;
}

/** Represents a metadata row for grouping in the visual list. */
export interface GroupMetadataRow {
    __elaris_group_metadata__: true;
    /** Unique key for this group instance (concatenated field values) */
    groupKey: string;
    /** The field being grouped at this level */
    field: string;
    /** The value of the field for this group */
    value: any;
    /** Nesting level (0-indexed) */
    level: number;
    /** Whether this group is expanded */
    isExpanded: boolean;
    /** Number of children in this group */
    count: number;
    /** Summary results calculated for this group */
    summaries?: Record<string, any>;
    /** Whether this row is a group footer */
    isFooter?: boolean;
    /** Whether this group continues from a previous page */
    continuedFromPrevPage?: boolean;
    /** Whether this group continues on the next page */
    continuesOnNextPage?: boolean;
}

// =============================================================================
//  State Functions
// =============================================================================

/**
 * Resolves the final list of columns based on configuration.
 * Injects the selection column if enabled and mode is not 'none'.
 */
export function resolveColumns(options: DataGridOptions): ColumnDefinition[] {
    const columns = [...(options.columns || [])];
    const isSelectionEnabled = !!options.selection?.enabled && options.selection?.mode === 'multiple';

    if (isSelectionEnabled) {
        // Only inject if not already present (avoid duplicates if recreateState is called)
        const hasSelection = columns.some(c => c.field === '__elaris_selection__');
        if (!hasSelection) {
            columns.unshift({
                field: '__elaris_selection__',
                caption: '',
                width: 40,
                fixed: true,
                fixedPosition: 'left',
                type: 'selection',
                allowSorting: false,
                allowFiltering: false
            });
        }
    } else {
        // Remove selection column if it was present
        return columns.filter(c => c.field !== '__elaris_selection__');
    }

    return columns;
}

/**
 * Create a fresh state object from user-provided options.
 */
export function createState(options: DataGridOptions): GridState {
    // Build initial column widths from column definitions
    const columnWidths: Record<string, number> = {};
    if (Array.isArray(options.columns)) {
        options.columns.forEach((col) => {
            if (col.width && typeof col.width === 'number') { // Only numbers for initial state
                columnWidths[col.field] = col.width;
            }
        });
    }

    const originalData = Array.isArray(options.dataSource) ? [...options.dataSource] : [];

    const columns = resolveColumns(options);
    if (options.selection?.enabled && options.selection?.mode !== 'none') {
        columnWidths['__elaris_selection__'] = 40;
    }

    const initialState: GridState = {
        originalData: originalData,
        data: [], // Will be processed by processData
        columns: columns,
        sortField: null,
        sortOrder: null,
        columnWidths: columnWidths,
        activeFilters: {},
        selectedRowKeys: new Set(),
        focusedRowKey: null,
        groupedFields: [],
        expandedGroups: new Set(),
        autoExpandAll: !!options.grouping?.autoExpandAll,
        searchQuery: '',
        currentPage: 0,
        pageSize: options.paging?.pageSize || 10,
    };

    // Process data initially to apply any default sorting/filtering
    const state = {
        ...initialState,
        data: processData(originalData, initialState),
    };

    return state;
}

/** 
 * Final processing for rendering. 
 * Converts flat processed data into a list that includes GroupMetadataRows.
 */
export function getFlatRenderData(state: GridState, options?: SummaryOptions, sortBySummary?: SortByGroupSummaryInfo[]): (RowData | GroupMetadataRow)[] {
    if (!state.groupedFields || state.groupedFields.length === 0) {
        return state.data;
    }

    const result: (RowData | GroupMetadataRow)[] = [];
    groupRecursive(state.data, state.groupedFields, 0, '', state.expandedGroups, state.autoExpandAll, result, options, sortBySummary);
    return result;
}

function groupRecursive(
    items: RowData[],
    fields: string[],
    level: number,
    parentKey: string,
    expandedGroups: Set<string>,
    autoExpandAll: boolean,
    result: (RowData | GroupMetadataRow)[],
    summaryOptions?: SummaryOptions,
    sortBySummary?: SortByGroupSummaryInfo[]
): void {
    if (level >= fields.length) {
        result.push(...items);
        return;
    }

    const field = fields[level];
    const groups = new Map<any, RowData[]>();

    items.forEach(item => {
        const val = item[field];
        if (!groups.has(val)) groups.set(val, []);
        groups.get(val)!.push(item);
    });

    // Handle sorting by group summary
    let sortedGroupValues = Array.from(groups.keys());
    const sortInfo = sortBySummary?.find(s => s.groupColumn === field || (!s.groupColumn && level === 0));

    if (sortInfo && summaryOptions?.groupItems) {
        const summaryItemIndex = typeof sortInfo.summaryItem === 'number'
            ? sortInfo.summaryItem
            : summaryOptions.groupItems.findIndex(i => i.summaryType === sortInfo.summaryItem || i.column === sortInfo.summaryItem);

        if (summaryItemIndex !== -1) {
            const summaryItem = summaryOptions.groupItems[summaryItemIndex];
            const groupSummaries = new Map<any, any>();

            // Pre-calculate summaries for sorting
            sortedGroupValues.forEach(val => {
                const groupItems = groups.get(val)!;
                const summaries = calculateSummaries(groupItems, [summaryItem]);
                groupSummaries.set(val, summaries[`${summaryItem.column}_${summaryItem.summaryType}`]);
            });

            sortedGroupValues.sort((a, b) => {
                const valA = groupSummaries.get(a);
                const valB = groupSummaries.get(b);
                const order = sortInfo.sortOrder === 'desc' ? -1 : 1;

                if (valA == null) return 1;
                if (valB == null) return -1;

                if (typeof valA === 'number' && typeof valB === 'number') {
                    return (valA - valB) * order;
                }
                return String(valA).localeCompare(String(valB)) * order;
            });
        }
    }

    sortedGroupValues.forEach((value) => {
        const groupItems = groups.get(value)!;
        const groupKey = parentKey ? `${parentKey}|${value}` : `${value}`;

        // If autoExpandAll is true, expandedGroups tracks MANUAL COLLAPSES.
        // If autoExpandAll is false, expandedGroups tracks MANUAL EXPANSIONS.
        const isExpanded = autoExpandAll
            ? !expandedGroups.has(groupKey)
            : expandedGroups.has(groupKey);

        const groupSummaries = (summaryOptions?.groupItems && summaryOptions.groupItems.length > 0)
            ? calculateSummaries(groupItems, summaryOptions.groupItems)
            : undefined;

        result.push({
            __elaris_group_metadata__: true,
            groupKey,
            field,
            value,
            level,
            isExpanded,
            count: groupItems.length,
            summaries: groupSummaries,
            isFooter: false
        });

        if (isExpanded) {
            groupRecursive(groupItems, fields, level + 1, groupKey, expandedGroups, autoExpandAll, result, summaryOptions, sortBySummary);

            // Add footer if group summaries are configured to show in footer
            if (summaryOptions?.groupItems?.some(s => s.showInGroupFooter)) {
                result.push({
                    __elaris_group_metadata__: true,
                    groupKey,
                    field,
                    value,
                    level,
                    isExpanded,
                    count: groupItems.length,
                    summaries: groupSummaries,
                    isFooter: true
                });
            }
        }
    });
}

/** Applies filtering and sorting to raw data to produce display data. */
function processData(data: RowData[], state: GridState): RowData[] {
    let result = [...data];

    // 0. Apply Global Search
    if (state.searchQuery) {
        const query = state.searchQuery.toLowerCase();
        const searchableFields = state.columns
            .filter(c => c.field && !c.field.startsWith('__elaris')) // Exclude selection column
            .map(c => c.field);

        result = result.filter(row => {
            return searchableFields.some(field => {
                const val = row[field];
                if (val == null) return false;
                return String(val).toLowerCase().includes(query);
            });
        });
    }

    // 1. Apply Filtering
    const filterFields = Object.keys(state.activeFilters);
    if (filterFields.length > 0) {
        result = result.filter(row => {
            return filterFields.every(field => {
                const selectedValues = state.activeFilters[field];
                if (!selectedValues || selectedValues.size === 0) return true;

                const val = row[field];
                return selectedValues.has(val);
            });
        });
    }

    // 2. Apply Sorting
    if (state.sortField && state.sortOrder) {
        const field = state.sortField;
        const order = state.sortOrder;

        result.sort((a, b) => {
            const valA = a[field];
            const valB = b[field];

            // Handle null/undefined values — push them to the end
            if (valA == null) return 1;
            if (valB == null) return -1;

            // Numeric comparison when both values are numbers
            if (typeof valA === 'number' && typeof valB === 'number') {
                return order === 'asc' ? valA - valB : valB - valA;
            }

            // String comparison (locale-aware) for everything else
            const strA = String(valA).toLowerCase();
            const strB = String(valB).toLowerCase();
            const cmp = strA.localeCompare(strB);

            return order === 'asc' ? cmp : -cmp;
        });
    }

    return result;
}


/**
 * Sort the data by a given field. Toggles direction if the same field is
 * sorted again. Returns a NEW state object (does not mutate the input).
 */
export function sortData(state: GridState, field: string): GridState {
    // Toggle direction if sorting the same field again
    const newSortOrder: SortOrder =
        state.sortField === field && state.sortOrder === 'asc' ? 'desc' : 'asc';

    const newState: GridState = {
        ...state,
        sortField: field,
        sortOrder: newSortOrder,
    };

    return {
        ...newState,
        data: processData(state.originalData, newState),
    };
}

/**
 * Applies a filter to a specific field.
 */
export function applyFilters(state: GridState, field: string, selectedValues: Set<any>): GridState {
    const newFilters = { ...state.activeFilters };

    if (selectedValues.size === 0) {
        delete newFilters[field];
    } else {
        newFilters[field] = selectedValues;
    }

    const newState: GridState = {
        ...state,
        activeFilters: newFilters,
    };

    return {
        ...newState,
        data: processData(state.originalData, newState),
    };
}

/**
 * Applies a global search query.
 */
export function applySearch(state: GridState, query: string): GridState {
    const newState: GridState = {
        ...state,
        searchQuery: query
    };

    return {
        ...newState,
        data: processData(state.originalData, newState),
    };
}

/**
 * Update data source in state (used by reload and option setter).
 */
export function updateData(state: GridState, newData: RowData[]): GridState {
    const originalData = [...newData];
    return {
        ...state,
        originalData,
        data: processData(originalData, state),
    };
}

/** Toggles the expansion state of a group. */
export function toggleGroup(state: GridState, key: string): GridState {
    const expandedGroups = new Set(state.expandedGroups);
    if (expandedGroups.has(key)) {
        expandedGroups.delete(key);
    } else {
        expandedGroups.add(key);
    }

    return {
        ...state,
        expandedGroups,
    };
}

/** Updates the list of fields to group by. */
export function updateGroupedFields(state: GridState, fields: string[], autoExpandAll?: boolean): GridState {
    return {
        ...state,
        groupedFields: [...fields],
        autoExpandAll: autoExpandAll ?? state.autoExpandAll,
        // Reset expanded groups if grouping changes to avoid orphans
        expandedGroups: new Set(),
    };
}

/** Results of summary calculations. */
export type SummaryResult = Record<string, any>;

/**
 * Calculates summaries for a set of data items.
 */
export function calculateSummaries(data: RowData[], items: SummaryItem[]): SummaryResult {
    const results: SummaryResult = {};

    items.forEach(item => {
        const field = item.column;
        const type = item.summaryType;
        const key = `${field}_${type}`;

        if (type === 'count') {
            results[key] = data.length;
            return;
        }

        const values = data
            .map(row => row[field])
            .filter(val => typeof val === 'number') as number[];

        if (values.length === 0) {
            results[key] = null;
            return;
        }

        switch (type) {
            case 'sum':
                results[key] = values.reduce((acc, v) => acc + v, 0);
                break;
            case 'min':
                results[key] = Math.min(...values);
                break;
            case 'max':
                results[key] = Math.max(...values);
                break;
            case 'avg':
                results[key] = values.reduce((acc, v) => acc + v, 0) / values.length;
                break;
        }
    });

    return results;
}

/**
 * Calculates total summaries for the current data in state.
 */
export function calculateTotalSummaries(data: RowData[], options: SummaryOptions): SummaryResult {
    return calculateSummaries(data, options.totalItems || []);
}

// =============================================================================
//  Pagination Functions
// =============================================================================

/** Navigate to a specific page (0-indexed). */
export function goToPage(state: GridState, page: number): GridState {
    return { ...state, currentPage: Math.max(0, page) };
}

/** Change the page size and reset to page 0. */
export function setPageSize(state: GridState, size: number): GridState {
    return { ...state, pageSize: size, currentPage: 0 };
}

/** Result of paginating render data. */
export interface PagedDataResult {
    pagedData: (RowData | GroupMetadataRow)[];
    totalCount: number;
    totalPages: number;
    currentPage: number;
    pageSize: number;
}

/**
 * Slices flat render data for the current page.
 * When paging is disabled, returns all data.
 */
export function getPagedData(
    renderData: (RowData | GroupMetadataRow)[],
    state: GridState,
    pagingEnabled: boolean
): PagedDataResult {
    if (!pagingEnabled) {
        return {
            pagedData: renderData,
            totalCount: renderData.length,
            totalPages: 1,
            currentPage: 0,
            pageSize: renderData.length,
        };
    }

    const totalCount = renderData.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / state.pageSize));
    // Clamp currentPage in case data size changed
    const currentPage = Math.min(state.currentPage, totalPages - 1);
    const start = currentPage * state.pageSize;
    const end = start + state.pageSize;

    return {
        pagedData: renderData.slice(start, end),
        totalCount,
        totalPages,
        currentPage,
        pageSize: state.pageSize,
    };
}
