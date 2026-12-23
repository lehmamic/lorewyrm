import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildCliPackage } from './build-cli-package.ts';
import { buildPluginApiPackage } from './build-plugin-api-package.ts';

const repositoryRoot = resolve(import.meta.dirname, '..');
const sources = join(repositoryRoot, 'src/packages/cli');
const fixtures = join(repositoryRoot, 'src/packages/plugin-api/fixtures');

const finishedMouse = {
  systemId: 'mausritter',
  values: { str: 9, dex: 11, wil: 8, hp: 3, pips: 4 },
  choices: {
    'mausritter:body:mouse#attributes': { rolls: [9, 11, 8] },
    'mausritter:body:mouse#background': { rolls: [1, 2], options: ['kitchen-forager'] },
    'mausritter:body:mouse#hit-protection': { rolls: [3] },
    'mausritter:body:mouse#pips': { rolls: [4] },
  },
  entries: [{ id: 'mausritter:body:mouse' }],
};

type PackageJson = { version: string; dependencies: Record<string, string> };

const readJson = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as PackageJson;

let consumer: string;
let target: string;

function lorewyrm(...args: string[]) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(target, 'lib/main.js'), ...args], {
    cwd: consumer,
    encoding: 'utf8',
  });
  return { status, output: `${stdout}${stderr}`.trim() };
}

beforeAll(async () => {
  consumer = realpathSync(mkdtempSync(join(tmpdir(), 'cli-consumer-')));
  target = join(consumer, 'node_modules/@lorewyrm/cli');
  const pluginApi = join(consumer, 'node_modules/@lorewyrm/plugin-api');
  mkdirSync(pluginApi, { recursive: true });
  mkdirSync(target, { recursive: true });
  await buildPluginApiPackage(pluginApi);
  await buildCliPackage(target);

  const installedFolders = createRequire(join(sources, 'package.json')).resolve.paths('ajv')!;
  for (const dependency of Object.keys(readJson(join(sources, 'package.json')).dependencies)) {
    const folder = join(consumer, 'node_modules', dependency);
    if (!existsSync(folder)) {
      const installed = installedFolders.map((root) => join(root, dependency)).find((path) => existsSync(path))!;
      mkdirSync(dirname(folder), { recursive: true });
      symlinkSync(installed, folder, 'junction');
    }
  }

  for (const part of ['manifest.json', 'pack.json', 'golden.json', 'src']) {
    cpSync(join(fixtures, 'plugins/mausritter', part), join(consumer, 'my-plugin', part), { recursive: true });
  }
}, 60_000);

afterAll(() => rmSync(consumer, { recursive: true, force: true }));

describe('package @lorewyrm/cli', () => {
  it('holds only the program, its description and the license', () => {
    const files = readdirSync(target, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(target, join(entry.parentPath, entry.name)));

    expect(files.sort()).toEqual(['LICENSE', 'README.md', 'lib/main.js', 'package.json']);
    expect(readFileSync(join(target, 'LICENSE'), 'utf8')).toMatch(/^MIT License/);
  });

  it('describes itself for npm', () => {
    const packageJson = readJson(join(target, 'package.json'));

    expect(packageJson).toMatchObject({
      name: '@lorewyrm/cli',
      license: 'MIT',
      type: 'module',
      bin: { lorewyrm: 'lib/main.js' },
      engines: { node: '>=22' },
    });
    expect(Object.keys(packageJson.dependencies).sort()).toEqual([
      '@js-joda/core',
      '@lorewyrm/plugin-api',
      'ajv',
      'esbuild',
      'fflate',
      'yaml',
    ]);
    expect(packageJson).not.toHaveProperty('private');
    expect(packageJson).not.toHaveProperty('scripts');
    expect(packageJson).not.toHaveProperty('devDependencies');
  });

  it('allows the version of the plugin API in this repository', () => {
    const range = readJson(join(target, 'package.json')).dependencies['@lorewyrm/plugin-api']!;
    const numbers = (version: string) => version.replace('^', '').split('.').map(Number) as [number, number, number];
    const [major, minor, patch] = numbers(readJson(join(fixtures, '../package.json')).version);
    const [fromMajor, fromMinor, fromPatch] = numbers(range);

    expect(range).toMatch(/^\^[1-9]\d*\.\d+\.\d+$/);
    expect(major).toBe(fromMajor);
    expect(minor > fromMinor || (minor === fromMinor && patch >= fromPatch)).toBe(true);
  });

  it('contains no path of this machine and leaves the dependencies outside', () => {
    const program = readFileSync(join(target, 'lib/main.js'), 'utf8');

    expect(program).toMatch(/^#!\/usr\/bin\/env node\n/);
    expect(program).not.toContain(repositoryRoot);
    expect(program).not.toContain(consumer);
    expect(program).not.toContain('@lorewyrm/browser-sign-in');
    expect(program).toMatch(/from "@lorewyrm\/plugin-api"/);
  });

  it('prints the version of the package', () => {
    expect(lorewyrm('--version')).toEqual({ status: 0, output: readJson(join(sources, 'package.json')).version });
  });

  it('builds, tests and releases a plugin and checks a pack outside the repository', () => {
    expect(lorewyrm('plugin', 'build', 'my-plugin')).toMatchObject({
      status: 0,
      output: expect.stringMatching(/^built mausritter \S+ in my-plugin[\\/]dist$/) as string,
    });
    expect(lorewyrm('plugin', 'test', 'my-plugin')).toMatchObject({
      status: 0,
      output: expect.stringMatching(/golden cases passed$/) as string,
    });
    cpSync(join(fixtures, 'plugins/mausritter'), join(consumer, 'released-plugin'), { recursive: true });
    const snapshots = join(consumer, 'released-plugin/migrations/fixtures');
    mkdirSync(join(snapshots, '0.1.0'), { recursive: true });
    writeFileSync(join(snapshots, '0.1.0/pip.json'), JSON.stringify(finishedMouse));
    expect(lorewyrm('plugin', 'release', 'released-plugin')).toMatchObject({
      status: 0,
      output: expect.stringMatching(/^mausritter \S+: 1 snapshots written to released-plugin/) as string,
    });
    expect(lorewyrm('pack', 'validate', join(fixtures, 'content-packs/dnd-2024-sample')).status).toBe(0);
  });

  it('inspects a package with the styles and the script inside the report', () => {
    const { status, output } = lorewyrm('inspect', 'my-plugin', '--output', 'report.html');

    expect({ status, output }).toMatchObject({
      status: 0,
      output: expect.stringContaining('Golden cases: ') as string,
    });
    const report = readFileSync(join(consumer, 'report.html'), 'utf8');
    expect(report).toContain('--ink-950');
    expect(report).toContain("document.querySelector('#search')");
  });

  it('fails with one message and exit code 1', () => {
    writeFileSync(join(consumer, 'pack.json'), '{}');

    const { status, output } = lorewyrm('pack', 'validate', '.');

    expect(status).toBe(1);
    expect(output).toMatch(/^The content pack in \. is invalid:/);
    expect(output).not.toContain('at ');
  });

  it('refuses a target that contains the sources', async () => {
    await expect(buildCliPackage(sources)).rejects.toThrow('contains the sources');
    expect(existsSync(join(sources, 'package.json'))).toBe(true);
  });
});
