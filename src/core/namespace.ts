/**
 * Elaris UI — Global Namespace
 *
 * This module establishes the root namespace object that Rollup will assign
 * to `window.Elaris` via the IIFE output format. All component registrations
 * happen by attaching constructors to sub-namespaces (e.g., Elaris.ui.DataGrid).
 *
 * Why a namespace object instead of bare exports?
 *  - Mirrors the DevExtreme/jQuery-UI pattern that ASP.NET developers expect.
 *  - Avoids polluting the global scope with individual class names.
 *  - Provides a single, discoverable entry point: `window.Elaris`.
 */

/**
 * Shape of the Elaris root namespace. Extend this interface as you add
 * new sub-namespaces (e.g., Elaris.data, Elaris.viz).
 */
export interface ElarisNamespace {
    ui: Record<string, unknown>;
    version: string;
}

const Elaris: ElarisNamespace = {
    /** Sub-namespace for all UI components */
    ui: {},

    /** Library version — useful for debugging and compatibility checks */
    version: '0.1.0',
};

export default Elaris;
