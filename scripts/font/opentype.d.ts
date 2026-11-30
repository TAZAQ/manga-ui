// Node resolves the package's "main" to an IIFE build with no named exports, so the scripts import the ES build directly.
declare module 'opentype.js/dist/opentype.mjs' {
  export * from 'opentype.js';
}
