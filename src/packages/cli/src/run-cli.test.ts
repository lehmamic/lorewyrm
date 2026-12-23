import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import packageJson from '../package.json' with { type: 'json' };
import { runCli } from './run-cli.ts';
import { contentPack, copyOfMausritter, temporaryFolder } from './test/fixtures.ts';

let log: MockInstance<typeof console.log>;
let error: MockInstance<typeof console.error>;
const printed = (spy: MockInstance) => spy.mock.calls.flat().join('\n');

beforeEach(() => {
  log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('runCli', () => {
  it('prints help and version', async () => {
    expect(await runCli(['--help'])).toBe(0);
    expect(printed(log)).toContain('lorewyrm pack check-options <folder> --plugin <folder>');

    log.mockClear();
    expect(await runCli(['plugin', 'build', '--help'])).toBe(0);
    expect(printed(log)).toMatch(/^Usage: lorewyrm plugin build <folder…>/);

    log.mockClear();
    expect(await runCli(['--version'])).toBe(0);
    expect(printed(log)).toBe(packageJson.version);
  });

  it.each([
    [[], 'Usage: lorewyrm <command>'],
    [['publish'], 'Unknown command "publish"'],
    [['plugin'], 'Unknown command "plugin"'],
    [['plugin', 'publish'], 'Unknown command "plugin publish"'],
    [['constructor'], 'Unknown command "constructor"'],
    [['upload'], 'Usage: lorewyrm upload'],
    [['upload', 'one', 'two'], 'Unexpected argument two'],
    [['upload', 'one', '--force'], 'Usage: lorewyrm upload'],
    [['upload', 'one', '--target'], 'Usage: lorewyrm upload'],
    [['plugin', 'build'], 'Usage: lorewyrm plugin build'],
    [['plugin', 'dev', '.', '--target', 'production'], 'plugin dev uploads only to local'],
    [['plugin', 'dev', '.', '--target', ''], 'plugin dev uploads only to local'],
    [['plugin', 'release'], 'Usage: lorewyrm plugin release <folder…>'],
    [['inspect'], 'Usage: lorewyrm inspect'],
    [['inspect', 'one', 'two'], 'Unexpected argument two'],
    [['inspect', 'one', '--with'], 'Usage: lorewyrm inspect'],
    [['pack', 'validate'], 'Usage: lorewyrm pack validate'],
    [['pack', 'check-options', contentPack], '--plugin <folder> is missing'],
  ])('explains the wrong usage %j', async (args, message) => {
    expect(await runCli(args)).toBe(1);
    expect(printed(error)).toContain(message);
    expect(printed(error)).toContain('Usage: lorewyrm');
  });

  it('runs a command', async () => {
    expect(await runCli(['pack', 'validate', contentPack])).toBe(0);
    expect(await runCli(['plugin', 'build', copyOfMausritter()])).toBe(0);
    expect(printed(log)).toMatch(/is valid\.\nbuilt mausritter /);
  });

  it('writes the report of a package', async () => {
    const output = join(temporaryFolder(), 'reports/sample.html');

    expect(await runCli(['inspect', contentPack, '--output', output])).toBe(0);

    expect(printed(log)).toMatch(/^content pack dnd-2024-sample 1\.0\.0: 5 entries/);
    expect(printed(log)).toContain(`Report: ${output}`);
    expect(readFileSync(output, 'utf8')).toContain('Ember Dart');
  });

  it('prints only the message of a failed command', async () => {
    expect(await runCli(['pack', 'validate', import.meta.dirname])).toBe(1);
    expect(printed(error)).toContain('is invalid');
    expect(printed(error)).not.toContain('Usage');
  });

  it('refuses an unknown target before it does anything', async () => {
    expect(await runCli(['upload', contentPack, '--target', 'staging'])).toBe(1);
    expect(printed(error)).toBe('Unknown target "staging", use local or production.');
  });
});
