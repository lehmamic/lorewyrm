import { execFile, execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { findCliProblem } from './aspire.ts';
import { CliError } from './cli.ts';
import { repository } from './instance.ts';

const run = promisify(execFile);

function hasInstalledPackages(): boolean {
  type Lock = { packages: Record<string, { version?: string; optional?: boolean; link?: boolean }> };
  const installed = join(repository, 'node_modules/.package-lock.json');
  if (!existsSync(installed)) {
    return false;
  }
  const { packages } = JSON.parse(readFileSync(installed, 'utf8')) as Lock;
  const wanted = (JSON.parse(readFileSync(join(repository, 'package-lock.json'), 'utf8')) as Lock).packages;
  return Object.entries(wanted).every(
    ([path, { version, optional, link }]) =>
      !path.includes('node_modules/') || link || (packages[path] ? packages[path].version === version : optional),
  );
}

const nodePty = 'node_modules/node-pty';

// node-pty has no prebuild for Linux, and without it no agent starts in the Studio.
export function planTerminalBuild(isInstalled: boolean, platform = process.platform, root = repository): string[][] {
  const isBuilt = isInstalled && existsSync(join(root, nodePty, 'build/Release/pty.node'));
  return platform !== 'linux' || isBuilt ? [] : [['npx', 'node-gyp', 'rebuild', `--directory=${nodePty}`]];
}

export async function setup(isDryRun: boolean) {
  const answers = async (file: string, args: string[], expected: RegExp) =>
    run(file, args).then(
      ({ stdout }) => expected.test(stdout),
      () => false,
    );
  const requirements = [
    { name: 'Node 24 or newer', ok: Number(process.versions.node.split('.')[0]) >= 24, next: 'Install Node 24.' },
    {
      name: '.NET 10 SDK',
      ok: await answers('dotnet', ['--list-sdks'], /^10\./m),
      next: 'Install the .NET 10 SDK: https://dotnet.microsoft.com/download',
    },
    { name: 'Docker', ok: await answers('docker', ['info'], /Server/), next: 'Start Docker.' },
    {
      name: 'Aspire CLI 17 or newer',
      ok: (await findCliProblem()) === null,
      next: 'Install the Aspire CLI: dotnet tool update -g Aspire.Cli',
    },
  ];
  const isInstalled = hasInstalledPackages();
  const commands = [
    // Replaces the whole folder, so only when a version differs.
    ...(isInstalled ? [] : [['npm', 'ci']]),
    ...planTerminalBuild(isInstalled),
    // Does nothing when this version is already there.
    ['npx', 'playwright', 'install', '--only-shell', 'chromium'],
    ['npm', 'run', 'plugins:fetch'],
  ];
  if (!isDryRun) {
    for (const [file, ...args] of commands) {
      console.error(`${file} ${args.join(' ')} …`);
      // Everything goes to stderr, stdout belongs to the result.
      execFileSync(file!, args, { cwd: repository, stdio: ['ignore', 2, 2] });
    }
  }
  const missing = requirements.filter(({ ok }) => !ok);
  if (missing.length > 0) {
    throw new CliError(
      `Missing: ${missing.map(({ name }) => name).join(', ')}`,
      missing.map(({ next }) => next).join('\n'),
      { data: { requirements } },
    );
  }
  return { requirements, commands: commands.map((command) => command.join(' ')) };
}
