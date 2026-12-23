import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { copyOfMausritter } from '../test/fixtures.ts';
import { devPlugin } from './dev-plugin.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('devPlugin', () => {
  it('builds again after a change and goes on after a broken build', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const plugin = copyOfMausritter();
    const source = join(plugin, 'src/system.ts');
    const code = readFileSync(source, 'utf8');
    const stop = new AbortController();
    const passed = () => log.mock.calls.filter(([line]) => String(line).endsWith('golden cases passed')).length;

    const watching = devPlugin(plugin, stop.signal);
    await vi.waitFor(() => expect(passed()).toBeGreaterThan(0), 10_000);

    writeFileSync(source, `${code}\nconst broken = ;\n`);
    await vi.waitFor(() => expect(String(error.mock.calls.at(-1)?.[0])).toContain('system.ts'), 10_000);

    const before = passed();
    writeFileSync(source, `${code}\nexport const marker = 'after the change';\n`);
    await vi.waitFor(() => expect(passed()).toBeGreaterThan(before), 10_000);

    stop.abort();
    await watching;
    expect(readFileSync(join(plugin, 'dist/system.js'), 'utf8')).toContain('after the change');
  }, 40_000);

  it('fails for a folder that does not exist', async () => {
    await expect(devPlugin(join(copyOfMausritter(), 'missing'))).rejects.toThrow('ENOENT');
  });
});
