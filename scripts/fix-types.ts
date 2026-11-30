// After vue-tsc emits dist/types: drop side-effect CSS imports (`import './styles/tokens.css'`). The CSS ships as
// dist/vue-manga-ui.css (imported by the app as 'vue-manga-ui/style.css'); in the types it only points at a file
// that is not there, which a TypeScript setup without Vite's *.css declarations reports as an error.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '..', 'dist', 'types');
let fixed = 0;
for (const file of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
  if (!file.endsWith('.d.ts')) continue;
  const path = join(dir, file);
  const src = readFileSync(path, 'utf8');
  const out = src.replace(/^import ['"][^'"]+\.css['"];\r?\n/gm, '');
  if (out !== src) {
    writeFileSync(path, out);
    fixed++;
  }
}
console.log(`dist/types: removed CSS imports from ${String(fixed)} file(s)`);
