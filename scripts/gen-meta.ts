/**
 * Single source of truth → everything generated: reads every component's types and JSDoc and writes
 *   docs/components/*.md   pages of the docs site (live demo + source + API tables)
 *   docs/public/llms.txt   index for agents; llms-full.txt has every API inline
 *   docs/public/meta.json  machine-readable API (the MCP server serves the same file from dist/)
 * Usage: node scripts/gen-meta.ts [--dist]   (--dist also copies meta.json into dist/)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createChecker } from 'vue-component-meta';

const root = `${join(import.meta.dirname, '..')}/`;
const pkg = JSON.parse(readFileSync(`${root}package.json`, 'utf8')) as { version: string; homepage: string };
const SITE = pkg.homepage;
const checker = createChecker(`${root}tsconfig.json`, { schema: false });

export interface Api {
  name: string;
  tag: string;
  slug: string;
  description: string;
  props: { name: string; type: string; default?: string; required: boolean; description: string }[];
  events: { name: string; type: string; description: string }[];
  slots: { name: string; type: string; description: string }[];
  exposed: { name: string; type: string; description: string }[];
  demo: string;
}

const kebab = (s: string): string => s.replace(/[A-Z]/g, (c, i: number) => (i ? '-' : '') + c.toLowerCase());
const jsdoc = (raw: string): string =>
  raw
    .split('\n')
    .map((l) => l.replace(/^\s*\/?\*+\/?\s?/, '').trimEnd())
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
/** JSDoc right before `anchor` in the source. */
const docBefore = (src: string, anchor: RegExp): string => {
  const m = new RegExp(String.raw`/\*\*((?:(?!\*/)[\s\S])*)\*/\s*` + anchor.source).exec(src);
  return m?.[1] ? jsdoc(m[1]) : '';
};

/**
 * A prop that also exists on the native element the attributes fall through to (MButton's `disabled`) is printed
 * with the merged attribute type (`Booleanish`): read the type as written in the component instead.
 */
function ownType(src: string, path: string, p: { getDeclarations: () => { file: string; range: [number, number] }[] }): string | undefined {
  const own = p.getDeclarations().find((d) => d.file === path);
  const text = own ? src.slice(own.range[0], own.range[1]) : '';
  return /^\w+\??:\s*([^;]+);?$/s.exec(text.trim())?.[1]?.trim();
}

const files = readdirSync(`${root}src/components`).filter((f) => f.endsWith('.vue')).sort();
const apis: Api[] = files.map((file) => {
  const name = file.replace('.vue', '');
  const path = `${root}src/components/${file}`;
  const src = readFileSync(path, 'utf8');
  const meta = checker.getComponentMeta(path);
  const modelDoc = docBefore(src, /const model = defineModel/);
  const demoPath = `${root}docs/demos/${kebab(name).slice(2)}-demo.vue`;
  const description = /<script setup lang="ts">\s*\/\*\*([\s\S]*?)\*\//.exec(src)?.[1];
  if (!description) throw new Error(`${file}: start <script setup> with a /** description */ block`);
  if (!existsSync(demoPath)) throw new Error(`${file}: missing demo docs/demos/${kebab(name).slice(2)}-demo.vue`);
  return {
    name,
    tag: `m-${kebab(name).slice(2)}`,
    slug: kebab(name).slice(2),
    description: jsdoc(description),
    // strict templates type the attributes that fall through to the native element (form, accesskey, innerHTML…)
    // and vue-component-meta lists them as props; keep the component's own, which are not declared only in node_modules
    props: meta.props
      .filter((p) => {
        const where = p.getDeclarations();
        return !p.global && !(where.length > 0 && where.every((d) => d.file.includes('/node_modules/')));
      })
      .map((p) => ({
        name: p.name,
        type: ownType(src, path, p) ?? p.type.replace(/ \| undefined$/, ''),
        ...(p.default !== undefined && { default: p.default }),
        required: p.required,
        description: p.description || (p.name === 'modelValue' ? modelDoc : ''),
      })),
    // vue-component-meta skips JSDoc on tuple-style emits (`done: []`), so read it from the source too
    events: meta.events.map((e) => ({
      name: e.name,
      type: e.type,
      description: e.description || (e.name === 'update:modelValue' ? 'v-model update.' : docBefore(src, new RegExp(String.raw`\b${e.name}: \[`))),
    })),
    slots: meta.slots.map((s) => ({ name: s.name, type: s.type, description: s.description })),
    exposed: meta.exposed
      .filter((e) => new RegExp(String.raw`function ${e.name}\(`).test(src))
      .map((e) => ({ name: e.name, type: e.type, description: docBefore(src, new RegExp(String.raw`function ${e.name}\(`)) })),
    demo: readFileSync(demoPath, 'utf8'),
  };
});

const cell = (s: string): string => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
function apiMarkdown(a: Api, level = '##'): string {
  const out: string[] = [];
  if (a.props.length) {
    out.push(`${level} Props`, '', '| Prop | Type | Default | Description |', '|---|---|---|---|');
    for (const p of a.props) out.push(`| \`${p.name}\`${p.required ? ' *' : ''} | \`${cell(p.type)}\` | ${p.default ? `\`${cell(p.default)}\`` : '—'} | ${cell(p.description)} |`);
    out.push('', 'Other HTML attributes (`id`, `class`, `aria-*`, `data-*`…) fall through to the component’s element and are type-checked.', '');
  }
  if (a.events.length) {
    out.push(`${level} Events`, '', '| Event | Payload | Description |', '|---|---|---|');
    for (const e of a.events) out.push(`| \`${e.name}\` | \`${cell(e.type)}\` | ${cell(e.description)} |`);
    out.push('');
  }
  if (a.slots.length) {
    out.push(`${level} Slots`, '', '| Slot | Props | Description |', '|---|---|---|');
    for (const s of a.slots) out.push(`| \`${s.name}\` | \`${cell(s.type)}\` | ${cell(s.description)} |`);
    out.push('');
  }
  if (a.exposed.length) {
    out.push(`${level} Exposed (via template ref)`, '', '| Method | Signature | Description |', '|---|---|---|');
    for (const e of a.exposed) out.push(`| \`${e.name}\` | \`${cell(e.type)}\` | ${cell(e.description)} |`);
    out.push('');
  }
  return out.join('\n');
}

const controlNames: Record<string, string> = {
  MDate: 'Date Picker',
  MInput: 'Text Input',
  MProgress: 'Progress Bar',
  MRadio: 'Radio Group',
  MRating: 'Star Rating',
  MToggle: 'Toggle Switch',
};

mkdirSync(`${root}docs/components`, { recursive: true });
mkdirSync(`${root}docs/public`, { recursive: true });
for (const a of apis) {
  const [intro = '', detail] = a.description.replaceAll('`', '').split(/(?<=\.) /);
  const summary = intro.length < 40 && detail ? `${intro} ${detail}` : intro;
  writeFileSync(
    `${root}docs/components/${a.slug}.md`,
    `---
title: ${a.name} — Animated Vue 3 ${controlNames[a.name] ?? a.name.slice(1)}
description: ${JSON.stringify(summary)}
---

<!-- generated by scripts/gen-meta.ts from src/components/${a.name}.vue — edit the component, not this file -->
<script setup>
import Demo from '../demos/${a.slug}-demo.vue';
</script>

# ${a.name} <Badge type="tip" text="&lt;${a.tag}&gt;" />

${a.description}

<div class="m-stage"><ClientOnly><Demo /></ClientOnly></div>

::: details Demo source
<<<../demos/${a.slug}-demo.vue
:::

${apiMarkdown(a)}`,
  );
}

// tokens: the light defaults from the :root block, each with its value in the dark block when it changes there
const tokenCss = readFileSync(`${root}src/styles/tokens.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const block = (selector: RegExp): Map<string, string> =>
  new Map([...(selector.exec(tokenCss)?.[1] ?? '').matchAll(/(--m-[\w-]+):\s*([^;]+);/g)].map(([, name = '', value = '']) => [name, value.trim()]));
const dark = block(/:where\(\.dark[^)]*\)\s*\{([^}]*)\}/);
const tokens = [...block(/:where\(:root\)\s*\{([^}]*)\}/)].map(([name, value]) => {
  const night = dark.get(name);
  return night === undefined ? { name, value } : { name, value, dark: night };
});
// AGENTS.md: every prop, event and slot carries a one-line JSDoc, because it becomes the docs, llms.txt and MCP text
const undocumented = apis.flatMap((a) =>
  [...a.props.map((p) => ['prop', p] as const), ...a.events.map((e) => ['event', e] as const), ...a.slots.map((s) => ['slot', s] as const)]
    .filter(([, x]) => !x.description.trim())
    .map(([kind, x]) => `${a.name} ${kind} ${x.name}`),
);
if (undocumented.length) throw new Error(`add a one-line /** JSDoc */ to: ${undocumented.join(', ')}`);
const meta = { name: 'vue-manga-ui', version: pkg.version, site: SITE, tokens, components: apis };
const json = JSON.stringify(meta, null, 2);
writeFileSync(`${root}docs/public/meta.json`, json);
if (process.argv.includes('--dist')) writeFileSync(`${root}dist/meta.json`, json);

const intro = `# vue-manga-ui

> Vue 3 UI controls that react like anime: squash and overshoot on springs, drawn effects (smoke, impact bursts, slashes, splashes) and manga sound-effect lettering on one canvas over the page. Zero runtime dependencies (vue is a peer). Inspired by Sakuga VFX (https://github.com/finktheartist/sakuga-vfx).

Install: \`npm i vue-manga-ui\`
Use: \`import MangaUi from 'vue-manga-ui'; import 'vue-manga-ui/style.css'; app.use(MangaUi)\` then \`<m-button>\` etc., or import \`{ MButton }\` directly.
Theme: override \`--m-*\` CSS variables on :root (\`--m-acc\`, \`--m-pri\`, \`--m-ink\`, \`--m-fx-line\` ...). Effects switch off under prefers-reduced-motion.
Machine-readable API: ${SITE}meta.json · MCP server: \`npx -p vue-manga-ui vue-manga-ui-mcp\`
`;
writeFileSync(
  `${root}docs/public/llms.txt`,
  `${intro}
## Components

${apis.map((a) => `- [${a.name}](${SITE}components/${a.slug}) \`<${a.tag}>\`: ${a.description}`).join('\n')}

## Optional

- [Full API in one file](${SITE}llms-full.txt)
- [meta.json](${SITE}meta.json)
`,
);
writeFileSync(
  `${root}docs/public/llms-full.txt`,
  `${intro}\n${apis.map((a) => `## ${a.name} \`<${a.tag}>\`\n\n${a.description}\n\n${apiMarkdown(a, '###')}\n### Example\n\n\`\`\`vue\n${a.demo.trim()}\n\`\`\`\n`).join('\n')}`,
);
console.log(`generated docs for ${String(apis.length)} components`);
