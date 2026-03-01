/**
 * Elaris UI — Library Entry Point
 *
 * This is the single entry file that Rollup bundles. It:
 *  1. Imports the namespace object (becomes `window.Elaris` in the IIFE)
 *  2. Imports all component classes
 *  3. Registers them on the namespace under their respective sub-namespaces
 *  4. Exports the namespace as the default export
 *
 * Adding a new component? Just import it and register it here.
 * Example:
 *   import { Button } from './ui/button/button.js';
 *   Elaris.ui.Button = Button;
 */

import Elaris from './core/namespace.js';
import { DataGrid } from './ui/datagrid/datagrid.js';
import { Button } from './ui/button/button.js';
import { TextBox } from './ui/inputs/textbox.js';
import { CheckBox } from './ui/inputs/checkbox.js';
import { Switch } from './ui/inputs/switch.js';
import { SelectBox } from './ui/inputs/selectbox.js';

// Re-export types so consumers can import them from the package root
export type {
    ColumnDefinition,
    RowData,
    DataGridOptions,
    GridState,
    SortOrder,
    ColumnResizingOptions,
    WordWrapOptions,
    RowAlternationOptions,
} from './ui/datagrid/datagrid.state.js';

// Register components on the Elaris.ui namespace
Elaris.ui.DataGrid = DataGrid;
Elaris.ui.Button = Button;
Elaris.ui.TextBox = TextBox;
Elaris.ui.CheckBox = CheckBox;
Elaris.ui.Switch = Switch;
Elaris.ui.SelectBox = SelectBox;

// The default export becomes the IIFE return value → window.Elaris
export default Elaris;
