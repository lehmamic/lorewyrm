import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, type ParseArgsOptionsConfig } from 'node:util';

import type { ContentPack } from '@lorewyrm/plugin-api';

import { inspectPackage } from './inspect/inspect-package.ts';
import { checkOptions } from './pack/check-options.ts';
import { invalidContentPack, requireValidContentPack } from './pack/content-pack-problems.ts';
import { entryTypeWarnings } from './pack/entry-type-warnings.ts';
import { lostTagWarnings, omitProblems, overviewLines } from './pack/overview-lines.ts';
import { packOverview } from './pack/pack-overview.ts';
import { requireValidRollTables, rollTableWarnings } from './pack/roll-table-warnings.ts';
import { textWarnings } from './pack/text-warnings.ts';
import { buildPlugin, pluginEntries, srdEntries } from './plugin/build-plugin.ts';
import { devPlugin } from './plugin/dev-plugin.ts';
import { readNamedPlugin } from './plugin/read-plugin-pack.ts';
import { releasePlugin } from './plugin/release-plugin.ts';
import { testPlugin } from './plugin/test-plugin.ts';
import { previewPlugin, screenshotOptions } from './preview/preview-plugin.ts';
import { displayPath, readJson } from './read-json.ts';
import { strictFailure } from './strict-failure.ts';
import { uploadPackage } from './upload/upload-package.ts';
import { UsageError } from './usage-error.ts';

type Command = { parameters: string; summary: string; run: (args: string[]) => Promise<number | void> };

const strictOption = { strict: { type: 'boolean', default: false } } as const;

const commands: Record<string, Command> = {
  upload: {
    parameters: '<folder|zip> [--target local|production] [--dry-run] [--details] [--strict]',
    summary:
      'Checks a rule plugin or content pack and uploads it to a server. --details names the ids of the overview, --strict ends with an error after warnings',
    run: async (args) => {
      const { positionals, values } = parse(
        args,
        {
          target: { type: 'string', default: 'local' },
          'dry-run': { type: 'boolean', default: false },
          details: { type: 'boolean', default: false },
          ...strictOption,
        },
        { min: 1, max: 1 },
      );
      await uploadPackage(resolve(positionals[0]!), {
        target: values.target,
        isDryRun: values['dry-run'],
        withIds: values.details,
        isStrict: values.strict,
      });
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
    parameters: '<folder…> [--strict]',
    summary: 'Checks a rule plugin and builds it into its dist folder, --strict makes warnings errors',
    run: async (args) => {
      const { positionals, values } = parse(args, strictOption, { min: 1 });
      let warnings = 0;
      for (const folder of positionals) {
        const { id, version } = await buildPlugin(resolve(folder));
        console.log(`built ${id} ${version} in ${displayPath(resolve(folder, 'dist'))}`);
        const entries = pluginEntries(resolve(folder));
        warnings += warn([
          ...textWarnings(entries, resolve(folder)),
          ...entryTypeWarnings(readNamedPlugin(resolve(folder)), entries),
          ...rollTableWarnings(entries, [], 'the plugin'),
        ]);
      }
      requireNoWarnings(warnings, values.strict);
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
      '[folder] [--character <file>] [--with <folder|zip>…] [--no-open] [--workflow <id> [--step <id>…]] [--flow <file> [--output <file>]] [--screenshot <folder> [--tab <id>…] [--width narrow|medium|wide…] [--locale de|en…]]',
    summary:
      'Shows the character sheet and the workflows of a rule plugin in the browser and builds it again after every change. --screenshot writes pictures and --flow plays a script, both with an installed Chrome or Chromium',
    run: (args) => {
      const { positionals, values } = parse(
        args,
        {
          character: { type: 'string' },
          with: { type: 'string', multiple: true },
          'no-open': { type: 'boolean', default: false },
          workflow: { type: 'string' },
          step: { type: 'string', multiple: true },
          flow: { type: 'string' },
          output: { type: 'string' },
          screenshot: { type: 'string' },
          tab: { type: 'string', multiple: true },
          width: { type: 'string', multiple: true },
          locale: { type: 'string', multiple: true },
        },
        { max: 1 },
      );
      checkPreviewOptions(values);
      const { screenshot, tab, width, locale, workflow, step, flow, output } = values;
      return previewPlugin(
        {
          directory: resolve(positionals[0] ?? '.'),
          character: values.character === undefined ? undefined : resolve(values.character),
          additions: (values.with ?? []).map((path) => resolve(path)),
          withBrowser: !values['no-open'],
          workflow,
          steps: step,
          flow: flow === undefined ? undefined : resolve(flow),
          output: output === undefined ? undefined : resolve(output),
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
    parameters: '<folder> [--plugin <folder> [--details]] [--strict]',
    summary:
      'Checks a content pack against the schema and the import rules, with --plugin also against its rule plugin, and shows which fields the pack overrides, omits and gets from it. --details names the ids, --strict makes warnings errors',
    run: (args) => {
      const { positionals, values } = parse(
        args,
        { plugin: { type: 'string' }, details: { type: 'boolean', default: false }, ...strictOption },
        { min: 1, max: 1 },
      );
      if (values.details && values.plugin === undefined) {
        throw new UsageError('--details works only with --plugin <folder>.');
      }
      const directory = resolve(positionals[0]!);
      requireValidContentPack(directory);
      const pack = readJson<ContentPack>(join(directory, 'pack.json'));
      const { manifest, entries } = pack;
      const plugin = values.plugin === undefined ? undefined : readNamedPlugin(resolve(values.plugin));
      if (plugin && plugin.manifest.id !== manifest.system) {
        throw new Error(
          `${displayPath(directory)}: the pack belongs to ${manifest.system}, the plugin is ${plugin.manifest.id}.`,
        );
      }
      const ofPlugin = values.plugin === undefined ? [] : pluginEntries(resolve(values.plugin));
      requireValidRollTables(directory, entries, ofPlugin);
      const overview = plugin && packOverview(pack, { pack: plugin.pack, srd: srdEntries(resolve(values.plugin!)) });
      const problems = overview ? omitProblems(overview) : [];
      if (problems.length > 0) {
        throw invalidContentPack(directory, problems);
      }
      console.log(`The content pack in ${displayPath(directory)} is valid.`);
      if (overview) {
        console.log(overviewLines(overview, values.details).join('\n'));
      }
      const warnings = warn([
        ...textWarnings(entries, directory),
        ...(plugin ? entryTypeWarnings(plugin, entries) : []),
        ...(plugin
          ? rollTableWarnings(entries, ofPlugin, 'this pack or the plugin')
          : rollTableWarnings(
              entries,
              [],
              'this pack',
              ' Check with --plugin <folder> for the entries of the plugin.',
            )),
        ...(overview ? lostTagWarnings(overview) : []),
      ]);
      requireNoWarnings(warnings, values.strict);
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

type PreviewValues = Partial<Record<'screenshot' | 'workflow' | 'flow' | 'output', string>> &
  Partial<Record<'tab' | 'width' | 'locale' | 'step', string[]>>;

function checkPreviewOptions(values: PreviewValues): void {
  const { screenshot, tab, width, locale, workflow, step, flow, output } = values;
  const given = (options: Record<string, unknown>) =>
    Object.entries(options).find(([, value]) => value !== undefined)?.[0];
  const empty = Object.entries({ screenshot, workflow, flow, output }).find(([, value]) => value === '')?.[0];
  if (empty) {
    throw new UsageError(`--${empty} needs a value.`);
  }
  const alone = screenshot === undefined ? given({ tab, width, locale }) : undefined;
  if (alone) {
    throw new UsageError(`--${alone} works only with --screenshot <folder>.`);
  }
  const besideFlow = flow === undefined ? undefined : given({ tab, step, workflow });
  if (besideFlow) {
    throw new UsageError(`--${besideFlow} does not go with --flow, the script says what is shown.`);
  }
  if (flow === undefined && output !== undefined) {
    throw new UsageError('--output works only with --flow <file>.');
  }
  if (step !== undefined && workflow === undefined) {
    throw new UsageError('--step works only with --workflow <id>.');
  }
  if (step !== undefined && step.length > 1 && screenshot === undefined) {
    throw new UsageError('Several --step work only with --screenshot <folder>.');
  }
  if (workflow !== undefined && tab !== undefined) {
    throw new UsageError('--tab does not go with --workflow, a step has no tabs.');
  }
}

function warn(warnings: string[]): number {
  for (const warning of warnings) {
    console.error(warning);
  }
  return warnings.length;
}

function requireNoWarnings(count: number, isStrict: boolean): void {
  if (isStrict && count > 0) {
    throw new Error(strictFailure(count));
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
