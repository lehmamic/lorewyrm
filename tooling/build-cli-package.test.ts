import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildCliPackage } from './build-cli-package.ts';
import { installCliPackage } from './cli-consumer.ts';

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

const filesOf = (folder: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .sort();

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
  ({ folder: consumer, cli: target } = await installCliPackage());

  for (const part of ['manifest.json', 'pack.json', 'golden.json', 'src']) {
    cpSync(join(fixtures, 'plugins/mausritter', part), join(consumer, 'my-plugin', part), { recursive: true });
  }
}, 120_000);

afterAll(() => rmSync(consumer, { recursive: true, force: true }));

describe('package @lorewyrm/cli', () => {
  it('holds only the program, the page of the preview, their description and the licenses', () => {
    const files = filesOf(target);

    expect(files.filter((file) => !file.startsWith('preview/assets/'))).toEqual([
      'LICENSE',
      'README.md',
      'THIRD-PARTY-NOTICES.md',
      'lib/main.js',
      'package.json',
      'preview/index.html',
    ]);
    expect(files).toContain('preview/assets/plugin-worker.js');
    expect(
      files.filter((file) => !/^preview\/assets\/.+\.(js|css|woff2)$|^[^p]|^package\.json$|^preview\/index/.test(file)),
    ).toEqual([]);
    expect(readFileSync(join(target, 'LICENSE'), 'utf8')).toMatch(/^MIT License/);
  });

  it('names every package in the page with its license text', () => {
    const notices = readFileSync(join(target, 'THIRD-PARTY-NOTICES.md'), 'utf8');

    for (const name of ['react', 'react-dom', 'relay-runtime', '@codemirror/view', 'lucide-react']) {
      expect(notices).toMatch(new RegExp(`^## ${name} \\d`, 'm'));
    }
    expect(notices).toMatch(/^## @fontsource-variable\/source-serif-4 \S+\n\nOFL-1\.1\n\n[^#]*SIL OPEN FONT LICENSE/m);
    expect(notices).not.toContain('@lorewyrm/');
  });

  it('has the same bytes wherever it is built, without source maps or paths of this machine', async () => {
    const elsewhere = mkdtempSync(join(tmpdir(), 'cli-elsewhere-'));
    try {
      const built = spawnSync(
        process.execPath,
        [join(import.meta.dirname, 'build-cli-package.ts'), join(elsewhere, 'dist')],
        { cwd: sources, encoding: 'utf8' },
      );
      expect(built.status, built.stderr).toBe(0);

      expect(filesOf(join(elsewhere, 'dist'))).toEqual(filesOf(target));
      for (const file of filesOf(target)) {
        const content = readFileSync(join(target, file));
        expect(content.equals(readFileSync(join(elsewhere, 'dist', file))), file).toBe(true);
        for (const path of [repositoryRoot, consumer, homedir(), 'sourceMappingURL=']) {
          expect(content.includes(path), `${file} contains ${path}`).toBe(false);
        }
      }
    } finally {
      rmSync(elsewhere, { recursive: true, force: true });
    }
  }, 60_000);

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
      'github-slugger',
      'mdast-util-to-string',
      'remark-gfm',
      'remark-parse',
      'unified',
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

  it('leaves the dependencies outside of the program', () => {
    const program = readFileSync(join(target, 'lib/main.js'), 'utf8');

    expect(program).toMatch(/^#!\/usr\/bin\/env node\n/);
    expect(program).not.toContain('@lorewyrm/browser-sign-in');
    expect(program).toMatch(/from "@lorewyrm\/plugin-api"/);
  });

  it('prints the version of the package', () => {
    expect(lorewyrm('--version')).toEqual({ status: 0, output: readJson(join(sources, 'package.json')).version });
  });

  it('builds, tests and releases a plugin and checks a pack outside the repository', () => {
    expect(lorewyrm('plugin', 'build', 'my-plugin')).toMatchObject({
      status: 0,
      output: expect.stringMatching(
        /^built mausritter \S+ in my-plugin[\\/]dist\nWarning: \d+ entries have no description [^\n]+\nWarning: \d+ entries have no summary [^\n]+\nWarning: 3 entry types have no name \(body, item, spell\)\. [^\n]+$/,
      ),
    });
    expect(lorewyrm('plugin', 'test', 'my-plugin')).toMatchObject({
      status: 0,
      output: expect.stringMatching(/golden cases passed$/) as string,
    });
    cpSync(join(fixtures, 'plugins/mausritter'), join(consumer, 'released-plugin'), { recursive: true });
    const snapshots = join(consumer, 'released-plugin/migrations/fixtures');
    rmSync(snapshots, { recursive: true });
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
