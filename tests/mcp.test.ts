// @vitest-environment node
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Talk to the real MCP server over stdio, the way an agent host does. */
// the meta `npm test` just generated (pretest), not a dist/ left over from an older build
const meta = join(import.meta.dirname, '..', 'docs', 'public', 'meta.json');
const server = join(import.meta.dirname, '..', 'mcp', 'server.js');

interface Reply {
  id: number;
  result?: Record<string, unknown>;
  error?: { code: number };
}
async function session(requests: object[], script = server, env: NodeJS.ProcessEnv = { MANGA_UI_META: meta }): Promise<Reply[]> {
  const p = spawn(process.execPath, [script], { env: { ...process.env, ...env } });
  let out = '';
  p.stdout.on('data', (d: Buffer) => (out += d.toString()));
  p.stdin.end(requests.map((r) => JSON.stringify({ jsonrpc: '2.0', ...r })).join('\n') + '\nnot json\n');
  await new Promise((r) => p.on('close', r));
  return out
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as never);
}
describe('MCP server', () => {
  it('speaks MCP: initialize, list tools, call them, report errors', async () => {
    const res = await session([
      { id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
      { method: 'notifications/initialized' },
      { id: 2, method: 'tools/list' },
      { id: 3, method: 'tools/call', params: { name: 'list_components' } },
      { id: 4, method: 'tools/call', params: { name: 'get_component', arguments: { name: '<m-toggle>' } } },
      { id: 5, method: 'tools/call', params: { name: 'get_setup' } },
      { id: 6, method: 'tools/call', params: { name: 'get_component', arguments: { name: 'nope' } } },
      { id: 7, method: 'tools/call', params: { name: 'hack' } },
      { id: 8, method: 'resources/list' },
      { id: 9, method: 'ping' },
      { id: 10, method: 'tools/call', params: { name: 'get_component', arguments: { name: 'MButton' } } },
    ]);
    const text = (id: number): string => JSON.stringify(res.find((r) => r.id === id)?.result);
    expect(res[0]?.result?.['protocolVersion']).toBe('2025-06-18');
    expect(text(2)).toContain('get_component');
    const { components } = JSON.parse(readFileSync(meta, 'utf8')) as { components: unknown[] };
    expect(components.length).toBeGreaterThan(10);
    expect(text(3).match(/<m-[a-z]+>/g)).toHaveLength(components.length);
    expect(text(4)).toContain('modelValue');
    expect(text(4)).toContain('v-model');
    // only the component's own props: not the native attributes strict templates type for fallthrough
    expect(text(4)).toContain('label');
    expect(text(4)).not.toContain('formaction');
    expect(text(4)).not.toContain('accesskey');
    // a prop the native <button> also has keeps the type the component declares, not the merged attribute type
    expect(text(10)).toContain('disabled');
    expect(text(10)).not.toContain('Booleanish');
    expect(text(5)).toContain('--m-acc');
    // every token with its default and its dark value; nothing leaks in from comments in tokens.css
    expect(text(5)).toContain('- --m-card: #ffffff (dark: #261b4d)');
    expect(text(5)).toContain('- --m-fx-ink: #1d1a4a\\n');
    expect(text(5)).not.toContain('*/');
    expect(text(6)).toContain('Unknown component');
    expect(res.find((r) => r.id === 7)?.error?.code).toBe(-32602);
    expect(res.find((r) => r.id === 8)?.error?.code).toBe(-32601);
    expect(res.find((r) => r.id === 9)?.result).toEqual({});
    expect(res.at(-1)?.error?.code).toBe(-32700);
  });
  it('finds its own meta.json when installed under a path with a space and non-ASCII letters', async () => {
    // the package layout: mcp/server.js next to dist/meta.json
    const dir = mkdtempSync(join(tmpdir(), 'my проект '));
    try {
      mkdirSync(join(dir, 'mcp'));
      mkdirSync(join(dir, 'dist'));
      copyFileSync(server, join(dir, 'mcp', 'server.js'));
      copyFileSync(meta, join(dir, 'dist', 'meta.json'));
      const res = await session([{ id: 1, method: 'ping' }], join(dir, 'mcp', 'server.js'), { MANGA_UI_META: '' });
      expect(res[0]?.result).toEqual({});
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
