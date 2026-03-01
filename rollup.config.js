/**
 * Rollup Configuration — Elaris UI
 *
 * Key decisions:
 *  - IIFE format: produces a self-executing bundle that assigns the library to
 *    `window.Elaris`, ideal for <script> tag consumption in ASP.NET MVC views.
 *  - Single entry point (src/index.ts): all modules are tree-shaken and merged
 *    into one output file, keeping deployment simple.
 *  - TypeScript plugin compiles .ts → .js inline during the bundle step.
 *  - Terser is applied only for production builds to keep dev builds readable.
 *  - BUILD env var switches between dev (readable) and production (minified).
 */

import terser from '@rollup/plugin-terser';
import typescript from '@rollup/plugin-typescript';

const isProduction = process.env.BUILD === 'production';

export default {
  input: 'src/index.ts',

  output: {
    file: 'dist/elaris-ui.js',
    format: 'iife',       // Self-executing function — no module loader needed
    name: 'Elaris',        // Global variable: window.Elaris
    sourcemap: !isProduction,
    banner: `/* Elaris UI v0.1.0 | (c) ${new Date().getFullYear()} ElarisLabs | MIT License */`,
  },

  plugins: [
    // Compile TypeScript → JavaScript during bundling
    typescript({
      tsconfig: './tsconfig.json',
      // Don't emit declarations during dev builds (faster)
      declaration: isProduction,
      declarationDir: isProduction ? 'dist/types' : undefined,
    }),

    // Minify only for production builds
    isProduction && terser({
      compress: { drop_console: true },
      format: { comments: false },
    }),
  ].filter(Boolean),  // Remove falsy entries (dev mode skips terser)
};
