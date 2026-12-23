import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { copyOfMausritter, editJson, mausritterPack } from '../test/fixtures.ts';
import { signInForUploads } from '../upload/upload-package.ts';
import { devPlugin } from './dev-plugin.ts';

vi.mock('../upload/upload-package.ts', () => ({ signInForUploads: vi.fn() }));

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

    const watching = devPlugin(plugin, { signal: stop.signal });
    await vi.waitFor(() => expect(passed()).toBeGreaterThan(0), 10_000);

    writeFileSync(source, `${code}\nconst broken = ;\n`);
    await vi.waitFor(() => expect(String(error.mock.calls.at(-1)?.[0])).toContain('system.ts'), 10_000);

    const before = passed();
    writeFileSync(source, `${code}\nexport const marker = 'after the change';\n`);
    await vi.waitFor(() => expect(passed()).toBeGreaterThan(before), 10_000);

    stop.abort();
    await watching;
    expect(readFileSync(join(plugin, 'dist/system.js'), 'utf8')).toContain('after the change');
    expect(signInForUploads).not.toHaveBeenCalled();
  }, 40_000);

  it('uploads every green build under one development version and goes on after a failed upload', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const plugin = copyOfMausritter();
    const source = join(plugin, 'src/system.ts');
    const code = readFileSync(source, 'utf8');
    const stop = new AbortController();
    const uploads: { version: string; script: string }[] = [];
    const upload = vi.fn((dist: string) => {
      const { version } = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8')) as { version: string };
      uploads.push({ version, script: readFileSync(join(dist, 'system.js'), 'utf8') });
      return uploads.length === 1 ? Promise.reject(new Error('the server is down')) : Promise.resolve();
    });
    vi.mocked(signInForUploads).mockResolvedValue(upload);

    const watching = devPlugin(plugin, { target: 'local', signal: stop.signal });
    await vi.waitFor(() => expect(error).toHaveBeenCalledWith('the server is down'), 10_000);

    writeFileSync(source, `${code}\nconst broken = ;\n`);
    await vi.waitFor(() => expect(String(error.mock.calls.at(-1)?.[0])).toContain('system.ts'), 10_000);
    expect(uploads.some(({ script }) => script.includes('broken'))).toBe(false);

    writeFileSync(source, `${code}\nexport const marker = 'after the change';\n`);
    await vi.waitFor(() => expect(uploads.at(-1)?.script).toContain('after the change'), 10_000);

    stop.abort();
    await watching;
    expect(existsSync(join(plugin, 'dist'))).toBe(false);
    expect(signInForUploads).toHaveBeenCalledExactlyOnceWith('local');
    expect(new Set(uploads.map(({ version }) => version)).size).toBe(1);
    expect(uploads[0]!.version).toMatch(/^\d+\.\d+\.\d+-dev\.\d{14}$/);
  }, 40_000);

  it('uploads from a temporary folder and leaves an existing dist folder alone', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const plugin = copyOfMausritter();
    cpSync(mausritterPack, join(plugin, 'compendium/mausritter-sample'), { recursive: true });
    mkdirSync(join(plugin, 'dist'));
    writeFileSync(join(plugin, 'dist/manifest.json'), 'the release');
    const stop = new AbortController();
    const uploads: { folder: string; plugin: string; pack: string }[] = [];
    vi.mocked(signInForUploads).mockResolvedValue((folder) => {
      const read = <T>(file: string) => JSON.parse(readFileSync(join(folder, file), 'utf8')) as T;
      uploads.push({
        folder,
        plugin: read<{ version: string }>('manifest.json').version,
        pack: read<{ manifest: { version: string } }>('compendium/mausritter-sample/pack.json').manifest.version,
      });
      return Promise.resolve();
    });

    const watching = devPlugin(plugin, { target: 'local', signal: stop.signal });
    await vi.waitFor(() => expect(uploads.length).toBeGreaterThan(0), 10_000);
    stop.abort();
    await watching;

    const [{ folder, ...versions }] = uploads as [(typeof uploads)[number]];
    expect(versions).toEqual({
      plugin: expect.stringMatching(/-dev\.\d{14}$/) as string,
      pack: expect.stringMatching(/-dev\.\d{14}$/) as string,
    });
    expect(existsSync(folder)).toBe(false);
    expect(readdirSync(join(plugin, 'dist'))).toEqual(['manifest.json']);
    expect(readFileSync(join(plugin, 'dist/manifest.json'), 'utf8')).toBe('the release');
  }, 20_000);

  it('writes the report after every green build into the same file', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const plugin = copyOfMausritter();
    const stop = new AbortController();
    const reports = () => log.mock.calls.flatMap(([text]) => /^Report: (.+)$/m.exec(String(text))?.[1] ?? []);

    const watching = devPlugin(plugin, { withReport: true, signal: stop.signal });
    await vi.waitFor(() => expect(reports()).toHaveLength(1), 10_000);
    editJson<{ name: { en: string } }>(join(plugin, 'manifest.json'), (manifest) => {
      manifest.name.en = 'Renamed Mice';
    });
    await vi.waitFor(() => expect(readFileSync(reports()[0]!, 'utf8')).toContain('Renamed Mice'), 10_000);
    stop.abort();
    await watching;

    expect(new Set(reports()).size).toBe(1);
    rmSync(dirname(reports()[0]!), { recursive: true });
  }, 40_000);

  it('uploads nothing when a golden case fails', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const plugin = copyOfMausritter();
    editJson<{ expected?: unknown }[]>(join(plugin, 'golden.json'), (cases) => {
      cases[0]!.expected = { values: {} };
    });
    const stop = new AbortController();
    const upload = vi.fn(() => Promise.resolve());
    vi.mocked(signInForUploads).mockResolvedValue(upload);

    const watching = devPlugin(plugin, { target: 'local', signal: stop.signal });
    await vi.waitFor(() => expect(String(error.mock.calls.at(-1)?.[0])).toContain(' failed:'), 10_000);
    stop.abort();
    await watching;

    expect(upload).not.toHaveBeenCalled();
  }, 20_000);

  it('does not watch when the sign-in fails', async () => {
    vi.mocked(signInForUploads).mockRejectedValue(new Error('no realm role'));

    await expect(devPlugin(copyOfMausritter(), { target: 'local' })).rejects.toThrow('no realm role');
  });

  it('fails for a folder that does not exist', async () => {
    await expect(devPlugin(join(copyOfMausritter(), 'missing'))).rejects.toThrow('ENOENT');
  });
});
