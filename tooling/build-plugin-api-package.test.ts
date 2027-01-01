import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { isBuiltin } from 'node:module';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildPluginApiPackage } from './build-plugin-api-package.ts';

const repositoryRoot = resolve(import.meta.dirname, '..');
const mausritter = join(repositoryRoot, 'src/packages/plugin-api/fixtures/plugins/mausritter');

let consumer: string;
let target: string;

const read = (file: string) => readFileSync(join(target, file), 'utf8');
const files = () =>
  readdirSync(target, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(target, join(entry.parentPath, entry.name)));

function runNode(...args: string[]) {
  const { status, stdout, stderr } = spawnSync(process.execPath, args, { cwd: consumer, encoding: 'utf8' });
  return { status, output: `${stdout}${stderr}`.trim() };
}

beforeAll(async () => {
  consumer = realpathSync(mkdtempSync(join(tmpdir(), 'plugin-api-consumer-')));
  target = join(consumer, 'node_modules/@lorewyrm/plugin-api');
  mkdirSync(target, { recursive: true });
  writeFileSync(join(consumer, 'package.json'), '{ "type": "module" }');
  await buildPluginApiPackage(target);
}, 60_000);

afterAll(() => rmSync(consumer, { recursive: true, force: true }));

describe('package @lorewyrm/plugin-api', () => {
  it('holds only what a plugin author needs', () => {
    const others = files().filter((file) => !/^(types\/.+\.d\.ts|lib\/chunk-\w+\.js)$/.test(file));

    expect(others.sort()).toEqual([
      'LICENSE',
      'README.md',
      'host/primitives.js',
      'host/shim-v1.js',
      'lib/host.js',
      'lib/index.js',
      'lib/testing.js',
      'lib/theme.js',
      'package.json',
      'schema/v1.json',
      'theme/theme-reference.json',
    ]);
    expect(files().filter((file) => /\.test\.|repository|fixtures/.test(file))).toEqual([]);
  });

  it('describes itself for npm', () => {
    const packageJson = JSON.parse(read('package.json')) as Record<string, unknown>;

    expect(packageJson).toMatchObject({ name: '@lorewyrm/plugin-api', license: 'MIT', type: 'module' });
    expect(packageJson).not.toHaveProperty('private');
    expect(packageJson).not.toHaveProperty('scripts');
    expect(packageJson).not.toHaveProperty('devDependencies');
    expect(read('LICENSE')).toMatch(/^MIT License/);
  });

  it('exports what the workspace exports, except the helpers of this repository', () => {
    const exportsOf = (json: string) => Object.keys((JSON.parse(json) as { exports: object }).exports);
    const source = readFileSync(join(repositoryRoot, 'src/packages/plugin-api/package.json'), 'utf8');

    expect(exportsOf(read('package.json'))).toEqual(
      exportsOf(source).filter((name) => name !== './testing/repository'),
    );
  });

  it('contains no path of this machine and imports only Node and itself', () => {
    for (const file of files()) {
      const text = read(file);
      expect(text, file).not.toContain(repositoryRoot);
      expect(text, file).not.toContain(consumer);
      if (/^(lib|types)\//.test(file)) {
        const imported = [...text.matchAll(/^(?:import\b|export\b|\})[^'";\n]*from ['"]([^'"]+)['"]/gm)].map(
          (match) => match[1]!,
        );
        expect(
          imported.filter((name) => !name.startsWith('.') && !isBuiltin(name)),
          file,
        ).toEqual([]);
      }
    }
  });

  it('checks a built plugin in plain Node', () => {
    writeFileSync(
      join(consumer, 'check.js'),
      `import { definePlugin, supportedApiVersions } from '@lorewyrm/plugin-api';
      import { createScriptHost, hostScripts } from '@lorewyrm/plugin-api/host';
      import { readPluginDirectory, verifyPluginContract } from '@lorewyrm/plugin-api/testing';
      import { resolveTheme } from '@lorewyrm/plugin-api/theme';
      import schema from '@lorewyrm/plugin-api/schema/v1.json' with { type: 'json' };
      import reference from '@lorewyrm/plugin-api/theme/theme-reference.json' with { type: 'json' };
      import { readFileSync } from 'node:fs';
      import { fileURLToPath } from 'node:url';

      const script = (name) => readFileSync(fileURLToPath(import.meta.resolve('@lorewyrm/plugin-api/host/' + name)), 'utf8');
      const { bundle, golden } = readPluginDirectory(${JSON.stringify(mausritter)});
      console.log(JSON.stringify({
        failures: verifyPluginContract(bundle, golden),
        cases: golden.length > 0,
        sameScripts: script('primitives.js') === hostScripts.primitives && script('shim-v1.js') === hostScripts.shims[0],
        apiVersion: createScriptHost(hostScripts, () => null).hostApi(1).apiVersion === supportedApiVersions[0],
        plugin: typeof definePlugin,
        schema: 'PluginManifest' in schema.$defs,
        accent: resolveTheme({}, 'dark').tokens.accent === reference.neutral.dark.accent,
      }));`,
    );

    const { output } = runNode('check.js');

    expect(output).toBe(
      JSON.stringify({
        failures: [],
        cases: true,
        sameScripts: true,
        apiVersion: true,
        plugin: 'function',
        schema: true,
        accent: true,
      }),
    );
  });

  it.each([
    ['NodeNext', 'NodeNext'],
    ['ESNext', 'Bundler'],
  ])('typechecks a plugin with module %s and resolution %s', (module, moduleResolution) => {
    const examples = [...read('README.md').matchAll(/^```ts\n([^]*?)^```/gm)].map((match) => match[1]!);
    expect(examples).toHaveLength(21);
    examples.forEach((example, index) => writeFileSync(join(consumer, `readme-${index}.ts`), example));
    writeFileSync(
      join(consumer, 'plugin.ts'),
      `import type { PluginBundle } from '@lorewyrm/plugin-api';
      import { type HostScripts, hostScripts } from '@lorewyrm/plugin-api/host';
      import { createFakeHost, verifyPluginContract } from '@lorewyrm/plugin-api/testing';
      import { type ResolvedTheme, resolveTheme } from '@lorewyrm/plugin-api/theme';

      export const scripts: HostScripts = hostScripts;
      export const theme: ResolvedTheme = resolveTheme({}, 'dark');
      export const accent: string = theme.tokens.accent;
      // @ts-expect-error an unknown token must not be any
      export const unknown = theme.tokens.unknown;
      export const check = (bundle: PluginBundle): string[] => (createFakeHost().load(bundle), verifyPluginContract(bundle, []));`,
    );
    writeFileSync(
      join(consumer, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          module,
          moduleResolution,
          target: 'ES2022',
          strict: true,
          noEmit: true,
          skipLibCheck: false,
          types: [],
        },
        files: ['plugin.ts', ...examples.map((_, index) => `readme-${index}.ts`)],
      }),
    );

    expect(runNode(join(repositoryRoot, 'node_modules/typescript-7/bin/tsc'), '-p', '.')).toEqual({
      status: 0,
      output: '',
    });
  });

  it('refuses a target that contains the sources', async () => {
    const sources = join(repositoryRoot, 'src/packages/plugin-api');

    await expect(buildPluginApiPackage(sources)).rejects.toThrow('contains the sources');
    expect(existsSync(join(sources, 'package.json'))).toBe(true);
  });
});
