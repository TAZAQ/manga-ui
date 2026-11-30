// Builds font/ from the skeletons in scripts/font/glyphs.ts. Run after editing a glyph: `npm run font`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FILE, buildFont } from './font/build.ts';

const dir = join(import.meta.dirname, '..', 'font');
const { woff, css } = buildFont();
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, FILE), woff);
writeFileSync(join(dir, 'm-udar.css'), css);
console.log(`font/${FILE}: ${(woff.length / 1024).toFixed(1)} KB`);
