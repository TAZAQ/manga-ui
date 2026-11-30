// @vitest-environment node
import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';

/** Talk to the real MCP server over stdio, the way an agent host does. */
async function session(requests: object[]): Promise<{ id: number; result?: Record<string, unknown>; error?: { code: number } }[]> {
  const p = spawn(process.execPath, [new URL('../mcp/server.js', import.meta.url).pathname]);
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
    ]);
    const text = (id: number): string => JSON.stringify(res.find((r) => r.id === id)?.result);
    expect(res[0]?.result?.['protocolVersion']).toBe('2025-06-18');
    expect(text(2)).toContain('get_component');
    expect(text(3).match(/<m-[a-z]+>/g)).toHaveLength(11);
    expect(text(4)).toContain('modelValue');
    expect(text(4)).toContain('v-model');
    expect(text(5)).toContain('--m-acc');
    expect(text(6)).toContain('Unknown component');
    expect(res.find((r) => r.id === 7)?.error?.code).toBe(-32602);
    expect(res.find((r) => r.id === 8)?.error?.code).toBe(-32601);
    expect(res.find((r) => r.id === 9)?.result).toEqual({});
    expect(res.at(-1)?.error?.code).toBe(-32700);
  });
});
