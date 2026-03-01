# Elaris UI

A zero-dependency, vanilla JavaScript UI component library built for ASP.NET Core MVC applications.

- **No framework** — pure vanilla JS, works everywhere
- **No runtime dependencies** — single `.js` + single `.css` file
- **ASP.NET Core MVC ready** — drop files into `wwwroot/lib/` and go
- **Themeable** — override CSS custom properties for instant re-theming
- **Scalable** — modular ES Modules internally, monolith IIFE for distribution

## Quick Start

### Installation

```bash
npm install
npm run build
```

This produces:
- `dist/elaris-ui.js` — minified IIFE bundle
- `css/elaris-theme.css` — complete stylesheet

### Usage in ASP.NET Core MVC

Copy the output files into your ASP.NET project:

```
wwwroot/
  lib/
    elaris/
      elaris-ui.js
      css/
        elaris-theme.css
        elaris-core.css
        components/
          datagrid.css
```

Reference them in your `_Layout.cshtml`:

```html
<!DOCTYPE html>
<html>
<head>
    <link rel="stylesheet" href="~/lib/elaris/css/elaris-theme.css" />
</head>
<body>
    @RenderBody()
    <script src="~/lib/elaris/elaris-ui.js"></script>
    @RenderSection("Scripts", required: false)
</body>
</html>
```

### Creating a DataGrid

In any `.cshtml` view or `<script>` block:

```html
<div id="employeeGrid"></div>

@section Scripts {
<script>
    var grid = new Elaris.ui.DataGrid('#employeeGrid', {
        columns: [
            { field: 'id',         caption: 'ID',         sortable: true },
            { field: 'name',       caption: 'Full Name',  sortable: true },
            { field: 'department', caption: 'Department', sortable: true },
            { field: 'salary',     caption: 'Salary',     sortable: true }
        ],
        dataSource: [
            { id: 1, name: 'Alice Johnson',  department: 'Engineering', salary: 95000 },
            { id: 2, name: 'Bob Smith',       department: 'Marketing',   salary: 72000 },
            { id: 3, name: 'Carol Williams',  department: 'Engineering', salary: 88000 },
            { id: 4, name: 'David Brown',     department: 'HR',          salary: 65000 }
        ]
    });
</script>
}
```

## API Reference

### `new Elaris.ui.DataGrid(selector, options)`

| Parameter | Type | Description |
|-----------|------|-------------|
| `selector` | `string \| HTMLElement` | CSS selector or DOM element for the grid container |
| `options.columns` | `Array<Object>` | Column definitions with `field`, `caption`, `sortable` |
| `options.dataSource` | `Array<Object>` | Array of row data objects |

### Instance Methods

#### `grid.reload()`
Re-renders the grid from the current data source.

```js
grid.reload();
```

#### `grid.option(key [, value])`
Get or set a configuration option. Setting triggers a re-render.

```js
// Get current data
var data = grid.option('dataSource');

// Update data
grid.option('dataSource', newData);

// Update columns
grid.option('columns', newColumns);
```

## Theming

Override CSS custom properties to theme the library:

```css
:root {
    --elaris-primary: #e63946;
    --elaris-border: #ccc;
    --elaris-bg: #f1faee;
    --elaris-radius: 4px;
}
```

### Available CSS Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `--elaris-primary` | `#4361ee` | Primary brand color |
| `--elaris-border` | `#dee2e6` | Border color |
| `--elaris-bg` | `#ffffff` | Background color |
| `--elaris-bg-alt` | `#f8f9fa` | Alternating row background |
| `--elaris-radius` | `8px` | Border radius |
| `--elaris-font-family` | `'Segoe UI', ...` | Font stack |
| `--elaris-text-color` | `#212529` | Primary text color |

## Development

```bash
# Development build (readable, with sourcemaps)
npm run dev

# Production build (minified, no console logs)
npm run build
```

## Architecture

```
src/
  core/
    namespace.js        # window.Elaris namespace definition
    utils.js            # Internal DOM & object helpers
  ui/
    datagrid/
      datagrid.js       # Public DataGrid class
      datagrid.renderer.js  # DOM rendering logic
      datagrid.state.js     # State management & sorting
  index.js              # Entry point — registers all components

css/
  elaris-core.css       # CSS variables & scoped reset
  elaris-theme.css      # Single entry stylesheet
  components/
    datagrid.css        # DataGrid BEM styles
```

## License

MIT © ElarisLabs
