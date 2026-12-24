import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { CliError } from './cli.ts';
import { repository } from './instance.ts';

const run = promisify(execFile);
export const appHost = join(repository, 'src/DmTool.AppHost/DmTool.AppHost.csproj');

export type Resource = { displayName: string; state: string; healthStatus?: string | null };
type RunningAppHost = { appHostPath: string; appHostPid: number };

// The profile "http" needs no trusted certificate, neither for the dashboard nor for its telemetry.
const environment = {
  ...process.env,
  ASPIRE_ALLOW_UNSECURED_TRANSPORT: 'true',
  // Without a terminal some types give Aspire a width of 0, and it prints nothing.
  TERM: 'dumb',
};

// Always names the AppHost of this checkout: the one of the person may run beside it.
export async function aspire(command: string[], rest: string[] = []): Promise<string> {
  const args = [...command, '--apphost', appHost, '--non-interactive', '--nologo', ...rest];
  try {
    return (await run('aspire', args, { cwd: repository, env: environment, maxBuffer: 256 * 1024 * 1024 })).stdout;
  } catch (error) {
    const { stdout = '', stderr = '', message } = error as Error & { stdout?: string; stderr?: string };
    throw new Error((stdout + stderr).trim() || message, { cause: error });
  }
}

// The CLI may print text around its JSON.
export function parseJson<Value>(output: string): Value {
  const start = output.search(/^[[{]/m);
  const end = Math.max(output.lastIndexOf('}'), output.lastIndexOf(']'));
  return JSON.parse(output.slice(start, end + 1)) as Value;
}

export async function findAppHost(): Promise<number | undefined> {
  const { stdout } = await run('aspire', ['ps', '--format', 'Json', '--non-interactive', '--nologo']);
  const running = /^\[/m.test(stdout) ? parseJson<RunningAppHost[]>(stdout) : [];
  return running.find(({ appHostPath }) => appHostPath === appHost)?.appHostPid;
}

// Older ones have no "aspire stop --pid", which cleanup needs.
const oldestCli = 17;

export async function findCliProblem(): Promise<string | null> {
  const version = await run('aspire', ['--version', '--nologo']).then(
    ({ stdout }) => stdout.trim(),
    () => '',
  );
  if (!version) {
    return 'The Aspire CLI is missing.';
  }
  return Number.parseInt(version) >= oldestCli ? null : `The Aspire CLI ${version} is older than ${oldestCli}.`;
}

export async function startAppHost(settings: Record<string, string | number>) {
  const values = Object.entries(settings).map(([name, value]) => `--${name}=${value}`);
  const output = await aspire(
    ['start', '--isolated', '--launch-profile', 'http', '--format', 'Json'],
    ['--', ...values],
  );
  return parseJson<{ appHostPid: number; dashboardUrl: string }>(output);
}

export async function waitForResource(name: string) {
  await aspire(['wait', name, '--timeout', '90']).catch(async (error: Error) => {
    const log = await readResourceLog(name, 20).catch(() => '');
    throw new CliError(`"${name}" did not start: ${error.message}\n${log}`, 'Correct the cause, then run it again.');
  });
}

export const readResourceLog = async (name: string, lines: number) =>
  (await aspire(['logs', name, '--tail', String(lines)]))
    .split('\n')
    .filter((line) => line.startsWith('['))
    .join('\n');

export const describeResources = async () =>
  parseJson<{ resources: Resource[] }>(await aspire(['describe', '--format', 'Json'])).resources;
