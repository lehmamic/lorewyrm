import { describe, expect, it } from 'vitest';

import { networkUses, networkUsesInSandbox, sandboxedFiles } from './plugin-sandbox.ts';

describe('plugin sandbox', () => {
  it('uses no network API in the plugin API and the plugins', () => {
    expect(networkUsesInSandbox()).toEqual([]);
  });

  it('checks the plugin API, its host scripts, the fixtures and every plugin', () => {
    expect(sandboxedFiles()).toEqual(
      expect.arrayContaining([
        'src/packages/plugin-api/src/index.ts',
        'src/packages/plugin-api/host/primitives.js',
        'src/packages/plugin-api/fixtures/plugins/mausritter/src/system.ts',
        'src/systems/dnd-2024/src/system.ts',
      ]),
    );
  });

  it.each([
    ["fetch('/graphql')", 'fetch'],
    ["globalThis.fetch('/graphql')", 'fetch'],
    ["globalThis['fetch']('/graphql')", 'fetch'],
    ["self.fetch('/graphql')", 'fetch'],
    ["const { fetch } = globalThis; fetch('/graphql')", 'fetch'],
    ['const request = fetch;', 'fetch'],
    ['const api = { fetch };', 'fetch'],
    ["new WebSocket('wss://x')", 'WebSocket'],
    ['new XMLHttpRequest()', 'XMLHttpRequest'],
    ["navigator.sendBeacon('/x')", 'sendBeacon'],
    ["import('/x.js')", 'import()'],
    ["(globalThis as any).fetch('/x')", 'fetch'],
    ["(self as unknown as { fetch: any }).fetch('/x')", 'fetch'],
    ["(<any>globalThis).fetch('/x')", 'fetch'],
    ["(globalThis satisfies object).fetch('/x')", 'fetch'],
    ["globalThis!.fetch('/x')", 'fetch'],
    ["globalThis.self.fetch('/x')", 'fetch'],
    ["(globalThis as any)['self'].fetch('/x')", 'fetch'],
    ["const { ['fetch']: f } = globalThis;", 'fetch'],
    ["const { 'fetch': f } = globalThis;", 'fetch'],
  ])('reports %j', (source, name) => {
    expect(networkUses('plugin.ts', source)).toContain(`plugin.ts:1 uses ${name}`);
  });

  it.each([
    "const text = 'fetch the lantern';",
    'spell.fetch;',
    '(spell as any).fetch;',
    'spell.self.fetch;',
    'const spell = { fetch: 1 };',
    '// fetch',
  ])('leaves %j alone', (source) => {
    expect(networkUses('plugin.ts', source)).toEqual([]);
  });
});
