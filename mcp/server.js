#!/usr/bin/env node
// MCP server for manga-vfx-ui: lets a coding agent look up components, props, events, slots, theming tokens and examples.
// Zero dependencies: MCP over stdio is newline-delimited JSON-RPC 2.0. Data comes from meta.json, generated from the
// component sources by scripts/gen-meta.ts. Run: npx -p manga-vfx-ui manga-vfx-ui-mcp
import { existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

/** @typedef {{ name: string, type: string, description: string, default?: string, required?: boolean }} Item */
/** @typedef {{ name: string, tag: string, slug: string, description: string, props: Item[], events: Item[], slots: Item[], exposed: Item[], demo: string }} Component */
/** @typedef {{ name: string, version: string, site: string, tokens: { name: string, value: string, dark?: string }[], components: Component[] }} Meta */

const candidates = [process.env['MANGA_VFX_META'], new URL('../dist/meta.json', import.meta.url).pathname, new URL('../docs/public/meta.json', import.meta.url).pathname];
const metaPath = candidates.find((p) => p && existsSync(p));
if (!metaPath) {
  console.error('manga-vfx-ui-mcp: meta.json not found; run `npm run docs:gen` (repo) or reinstall the package');
  process.exit(1);
}
const meta = /** @type {Meta} */ (JSON.parse(readFileSync(metaPath, 'utf8')));

/** @param {Item[]} rows @param {string} title @returns {string} */
const table = (rows, title) =>
  rows.length ? `\n## ${title}\n${rows.map((r) => `- \`${r.name}\`: \`${r.type}\`${r.default ? ` = ${r.default}` : ''}${r.required ? ' (required)' : ''}${r.description ? ` — ${r.description}` : ''}`).join('\n')}\n` : '';

/** @param {string} q @returns {Component | undefined} */
const find = (q) => {
  const k = q.toLowerCase().replace(/^<|>$/g, '').replace(/[-_]/g, '');
  return meta.components.find((c) => [c.name, c.tag, c.slug].some((n) => n.toLowerCase().replace(/[-_]/g, '') === k));
};

/** @type {Record<string, { description: string, inputSchema: object, run: (args: Record<string, unknown>) => string }>} */
const tools = {
  list_components: {
    description: 'List every manga-vfx-ui component with its tag and what it does. Start here.',
    inputSchema: { type: 'object', properties: {} },
    run: () => meta.components.map((c) => `- ${c.name} <${c.tag}>: ${c.description}`).join('\n') + `\n\nDocs: ${meta.site}`,
  },
  get_component: {
    description: 'Full API of one component (props, v-model, events, slots, exposed methods) plus a working example. Accepts MButton, m-button or button.',
    inputSchema: { type: 'object', properties: { name: { type: 'string', description: 'Component name, tag or slug' } }, required: ['name'] },
    run: ({ name }) => {
      const c = find(typeof name === 'string' ? name : '');
      if (!c) return `Unknown component "${String(name)}". Known: ${meta.components.map((x) => x.name).join(', ')}`;
      return `# ${c.name} <${c.tag}>\n\n${c.description}\n${table(c.props, 'Props')}${table(c.events, 'Events')}${table(c.slots, 'Slots')}${table(c.exposed, 'Exposed (template ref)')}\n## Example\n\n\`\`\`vue\n${c.demo.trim()}\n\`\`\`\n\nDocs: ${meta.site}components/${c.slug}`;
    },
  },
  get_setup: {
    description: 'How to install, register and theme the kit (CSS variables with their defaults).',
    inputSchema: { type: 'object', properties: {} },
    run: () =>
      [
        `# manga-vfx-ui ${meta.version}`,
        'Install: npm i github:TAZAQ/manga-vfx-ui-kit (or a release tarball from https://github.com/TAZAQ/manga-vfx-ui-kit/releases)',
        "Register all: import MangaVfx from 'manga-vfx-ui'; import 'manga-vfx-ui/style.css'; app.use(MangaVfx) — then <m-button> etc.",
        "Or per component: import { MButton } from 'manga-vfx-ui' (still import the CSS once).",
        "Font (optional): import 'manga-vfx-ui/font.css' for M Udar, the kit's caps display face (Latin + Cyrillic).",
        'Theme: set any token on :root; defaults have zero specificity. Dark theme: class "dark" or data-theme="dark" on <html> (or any ancestor) switches to the dark values.',
        ...meta.tokens.map((t) => `- ${t.name}: ${t.value}${t.dark === undefined ? '' : ` (dark: ${t.dark})`}`),
        'Effects (burst, puff, shards, splash, slash, speedLines, ticks, wobble, sparkle, sfx) are exported for custom elements; they take page coordinates, see at(el).',
      ].join('\n'),
  },
};

/** @param {unknown} msg @returns {void} */
const send = (msg) => {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
};

/** @typedef {{ id?: string | number, method?: string, params?: Record<string, unknown> }} Request */

/** @type {Record<string, (params: Record<string, unknown>) => unknown>} */
const methods = {
  initialize: (params) => ({ protocolVersion: params['protocolVersion'] ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'manga-vfx-ui', version: meta.version } }),
  ping: () => ({}),
  'tools/list': () => ({ tools: Object.entries(tools).map(([name, t]) => ({ name, description: t.description, inputSchema: t.inputSchema })) }),
  'tools/call': (params) => {
    const name = String(params['name']);
    const tool = tools[name];
    if (!tool) throw Object.assign(new Error(`Unknown tool ${name}`), { code: -32602 });
    return { content: [{ type: 'text', text: tool.run(/** @type {Record<string, unknown>} */ (params['arguments'] ?? {})) }] };
  },
};

/** @param {Request} req @returns {void} */
function handle(req) {
  const { id, method = '', params = {} } = req;
  if (id === undefined) return; // notifications need no answer
  const fn = methods[method];
  if (!fn) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
    return;
  }
  try {
    send({ jsonrpc: '2.0', id, result: fn(params) });
  } catch (e) {
    const err = /** @type {Error & { code?: number }} */ (e);
    send({ jsonrpc: '2.0', id, error: { code: err.code ?? -32603, message: err.message } });
  }
}

createInterface({ input: process.stdin }).on('line', (line) => {
  if (!line.trim()) return;
  try {
    handle(/** @type {Request} */ (JSON.parse(line)));
  } catch {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
});
