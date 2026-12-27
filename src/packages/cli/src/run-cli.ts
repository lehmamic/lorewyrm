import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, type ParseArgsOptionsConfig } from 'node:util';

import type { ContentPack } from '@lorewyrm/plugin-api';

import { inspectPackage } from './inspect/inspect-package.ts';
import { checkOptions } from './pack/check-options.ts';
import { requireValidContentPack } from './pack/content-pack-problems.ts';
import { textWarnings } from './pack/text-warnings.ts';
import { buildPlugin, pluginEntries } from './plugin/build-plugin.ts';
import { devPlugin } from './plugin/dev-plugin.ts';
import { releasePlugin } from './plugin/release-plugin.ts';
import { testPlugin } from './plugin/test-plugin.ts';
import { previewPlugin, screenshotOptions } from './preview/preview-plugin.ts';
import { displayPath, readJson } from './read-json.ts';
import { uploadPackage } from './upload/upload-package.ts';
import { UsageError } from './usage-error.ts';

type Command = { parameters: string; summary: string; run: (args: string[]) => Promise<number | void> };

const commands: Record<string, Command> = {
  upload: {
    parameters: '<folder|zip> [--target local|production] [--dry-run]',
    summary: 'Checks a rule plugin or content pack and uploads it to a server',
    run: async (args) => {
      const { positionals, values } = parse(
        args,
        { target: { type: 'string', default: 'local' }, 'dry-run': { type: 'boolean', default: false } },
        { min: 1, max: 1 },
      );
      await uploadPackage(resolve(positionals[0]!), { target: values.target, isDryRun: values['dry-run'] });
    },
  },
  inspect: {
    parameters:
      '<folder|zip> [--with <folder|zip>…] [--reference <file>] [--compare <folder|zip|local|production[@version]>] [--output <file>]',
    summary: 'Writes an HTML report of what a rule plugin or content pack contains and what is missing',
    run: async (args) => {
      const { positionals, values } = parse(
        args,
        {
          with: { type: 'string', multiple: true },
          reference: { type: 'string' },
          compare: { type: 'string' },
          output: { type: 'string' },
        },
        { min: 1, max: 1 },
      );
      console.log(await inspectPackage(resolve(positionals[0]!), values));
    },
  },
  'plugin build': {
    parameters: '<folder…>',
    summary: 'Checks a rule plugin and builds it into its dist folder',
    run: async (args) => {
      for (const folder of parse(args, {}, { min: 1 }).positionals) {
        const { id, version } = await buildPlugin(resolve(folder));
        console.log(`built ${id} ${version} in ${displayPath(resolve(folder, 'dist'))}`);
        warn(textWarnings(pluginEntries(resolve(folder)), resolve(folder)));
      }
    },
  },
  'plugin test': {
    parameters: '<folder…>',
    summary: 'Builds a rule plugin and runs its golden cases and migration snapshots',
    run: async (args) => {
      for (const folder of parse(args, {}, { min: 1 }).positionals) {
        console.log(await testPlugin(resolve(folder)));
      }
    },
  },
  'plugin release': {
    parameters: '<folder…>',
    summary: 'Tests a rule plugin and writes the character snapshots of its version',
    run: async (args) => {
      for (const folder of parse(args, {}, { min: 1 }).positionals) {
        console.log(await releasePlugin(resolve(folder)));
      }
    },
  },
  'plugin dev': {
    parameters: '[folder] [--target local] [--inspect]',
    summary:
      'Builds and tests a rule plugin after every change, with --target local it uploads it too, with --inspect it writes the report of inspect',
    run: (args) => {
      const { positionals, values } = parse(
        args,
        { target: { type: 'string' }, inspect: { type: 'boolean', default: false } },
        { max: 1 },
      );
      if (values.target !== undefined && values.target !== 'local') {
        throw new UsageError(`plugin dev uploads only to local, not to "${values.target}".`);
      }
      return devPlugin(resolve(positionals[0] ?? '.'), { target: values.target, withReport: values.inspect });
    },
  },
  'plugin preview': {
    parameters:
      '[folder] [--character <file>] [--with <folder|zip>…] [--no-open] [--screenshot <folder> [--tab <id>…] [--width narrow|medium|wide…] [--locale de|en…]]',
    summary:
      'Shows the character sheet of a rule plugin in the browser and builds it again after every change, with --screenshot it writes pictures of the sheet with an installed Chrome or Chromium',
    run: (args) => {
      const { positionals, values } = parse(
        args,
        {
          character: { type: 'string' },
          with: { type: 'string', multiple: true },
          'no-open': { type: 'boolean', default: false },
          screenshot: { type: 'string' },
          tab: { type: 'string', multiple: true },
          width: { type: 'string', multiple: true },
          locale: { type: 'string', multiple: true },
        },
        { max: 1 },
      );
      const { screenshot, tab, width, locale } = values;
      const alone = Object.entries({ tab, width, locale }).find(([, value]) => value !== undefined);
      if (screenshot === undefined && alone) {
        throw new UsageError(`--${alone[0]} works only with --screenshot <folder>.`);
      }
      if (screenshot === '') {
        throw new UsageError('--screenshot needs a folder.');
      }
      return previewPlugin(
        {
          directory: resolve(positionals[0] ?? '.'),
          character: values.character === undefined ? undefined : resolve(values.character),
          additions: (values.with ?? []).map((path) => resolve(path)),
          withBrowser: !values['no-open'],
          screenshots:
            screenshot === undefined
              ? undefined
              : screenshotOptions({ folder: resolve(screenshot), tabs: tab, widths: width, locales: locale }),
        },
        { pageFolder: fileURLToPath(new URL('../preview/', import.meta.url)) },
      );
    },
  },
  'pack validate': {
    parameters: '<folder>',
    summary: 'Checks a content pack against the schema and the import rules',
    run: (args) => {
      const directory = resolve(parse(args, {}, { min: 1, max: 1 }).positionals[0]!);
      requireValidContentPack(directory);
      console.log(`The content pack in ${displayPath(directory)} is valid.`);
      warn(textWarnings(readJson<ContentPack>(join(directory, 'pack.json')).entries, directory));
      return Promise.resolve();
    },
  },
  'pack check-options': {
    parameters: '<folder> --plugin <folder>',
    summary: 'Runs the script check-options of a rule plugin with a content pack',
    run: (args) => {
      const { positionals, values } = parse(args, { plugin: { type: 'string' } }, { min: 1, max: 1 });
      if (!values.plugin) {
        throw new UsageError('--plugin <folder> is missing.');
      }
      return Promise.resolve(checkOptions(resolve(positionals[0]!), resolve(values.plugin)));
    },
  },
};

function warn(warnings: string[]): void {
  for (const warning of warnings) {
    console.error(warning);
  }
}

function parse<T extends ParseArgsOptionsConfig>(
  args: string[],
  options: T,
  { min = 0, max = Infinity }: { min?: number; max?: number },
) {
  const parsed = parseArgs({ args, options, allowPositionals: true });
  if (parsed.positionals.length < min) {
    throw new UsageError('An argument is missing.');
  }
  if (parsed.positionals.length > max) {
    throw new UsageError(`Unexpected argument ${parsed.positionals[max]}.`);
  }
  return parsed;
}

function usageOf(name: string): string {
  return `Usage: lorewyrm ${name} ${commands[name]!.parameters}`;
}

function usage(): string {
  const lines = Object.entries(commands).map(
    ([name, { parameters, summary }]) => `  lorewyrm ${name} ${parameters}\n      ${summary}`,
  );
  return [
    'Usage: lorewyrm <command>',
    ...lines,
    '  lorewyrm --help | --version',
    'Environment variables and examples: https://www.npmjs.com/package/@lorewyrm/cli',
  ].join('\n');
}

function version(): string {
  return (JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }).version;
}

function isUsageError(error: unknown): boolean {
  const { code } = error as { code?: unknown };
  return error instanceof UsageError || (typeof code === 'string' && code.startsWith('ERR_PARSE_ARGS_'));
}

export async function runCli(args: string[]): Promise<number> {
  const name = ['plugin', 'pack'].includes(args[0] ?? '') ? args.slice(0, 2).join(' ') : (args[0] ?? '');
  const command = Object.hasOwn(commands, name) ? commands[name] : undefined;

  if (args.includes('--help') || args.includes('-h')) {
    console.log(command ? `${usageOf(name)}\n${command.summary}` : usage());
    return 0;
  }
  if (name === '--version') {
    console.log(version());
    return 0;
  }
  if (!command) {
    console.error(name ? `Unknown command "${name}".\n${usage()}` : usage());
    return 1;
  }

  try {
    return (await command.run(args.slice(name.split(' ').length))) ?? 0;
  } catch (error) {
    console.error((error as Error).message);
    if (isUsageError(error)) {
      console.error(usageOf(name));
    }
    return 1;
  }
}
