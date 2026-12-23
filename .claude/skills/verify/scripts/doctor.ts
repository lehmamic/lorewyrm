import { execFile } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { promisify } from 'node:util';

import { script } from './cli.ts';
import { askApi } from './client.ts';
import { type Instance, isRunning, localUrl, repository } from './instance.ts';

type Check = [name: string, next: string, findProblem: () => Promise<string | null>];
export type CheckResult = { name: string; ok: boolean; problem?: string; next?: string };

const run = promisify(execFile);
const replace = `Run: ${script} cleanup, then: ${script} launch`;
const followsServer = `Repair the FAIL above first. When there is none: ${replace}`;
const serverLog = `Look at: ${script} logs server`;

function findNewerFile(folder: string, builtAt: number): string | null {
  const ignored = new Set(['bin', 'obj', 'dist', 'out', 'release', 'node_modules', '__generated__']);
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) {
      const found = ignored.has(entry.name) ? null : findNewerFile(path, builtAt);
      if (found) {
        return found;
      }
    } else if (statSync(path).mtimeMs > builtAt) {
      return path;
    }
  }
  return null;
}

function expectCurrentBuild(folders: string[], builtAt: number): string | null {
  for (const folder of folders) {
    const newer = findNewerFile(join(repository, 'src', folder), builtAt);
    if (newer) {
      return `${relative(repository, newer)} is newer than the build`;
    }
  }
  return null;
}

export async function examine(instance: Instance): Promise<CheckResult[]> {
  const { ports, processes, containers } = instance;
  const checks: Check[] = [
    ['launch finished', replace, async () => (instance.ready ? null : 'it was interrupted')],
    ...processes.map(({ name, pid, command }): Check => [
      `${name} runs and owns its port`,
      name === 'server' ? `Run: ${script} rebuild-server` : replace,
      async () => {
        if (!isRunning({ name, pid, command })) {
          return `process ${pid} is gone, see logs/${name}.log`;
        }
        const port = ports[name as 'harness' | 'server' | 'web'];
        const { stdout } = await run('lsof', ['-nP', '-t', `-iTCP:${port}`, '-sTCP:LISTEN']);
        return stdout.trim().split('\n').includes(String(pid)) ? null : `port ${port} belongs to ${stdout.trim()}`;
      },
    ]),
    [
      'containers run',
      replace,
      async () => {
        const { stdout } = await run('docker', ['inspect', '--format', '{{.State.Running}}', ...containers]);
        return containers.length === 2 && !stdout.includes('false') ? null : 'MongoDB or Mailpit has stopped';
      },
    ],
    [
      'server is healthy through the web app',
      serverLog,
      async () => {
        const health = await fetch(`${localUrl(ports.server)}/health`);
        const signedOut = await fetch(`${localUrl(ports.web)}/bff/user`);
        return health.ok && signedOut.status === 401 ? null : `/health ${health.status}, /bff/user ${signedOut.status}`;
      },
    ],
    [
      'sign-in goes to the local issuer',
      followsServer,
      async () => {
        const response = await fetch(`${localUrl(ports.web)}/bff/login`, { redirect: 'manual' });
        const location = response.headers.get('location') ?? `status ${response.status}`;
        return location.startsWith(`${localUrl(ports.harness)}/`) ? null : `it goes to ${location}`;
      },
    ],
    [
      'token works and the seed is there',
      followsServer,
      async () => {
        const { answer, isOk } = await askApi(instance, 'gm', '{ myCampaigns { name } }');
        return isOk && JSON.stringify(answer).includes('The Dimming Lamps') ? null : JSON.stringify(answer);
      },
    ],
    [
      'server is built from the current code',
      `Run: ${script} rebuild-server`,
      async () => {
        const folders = ['DmTool.Domain', 'DmTool.Application', 'DmTool.Infrastructure', 'DmTool.Server', 'systems'];
        return expectCurrentBuild(folders, instance.serverBuiltAt);
      },
    ],
    [
      'harness runs the current scripts',
      replace,
      async () => {
        const changed = ['harness.ts', 'issuer.ts', 'recorder.ts', 'steps.ts'].find(
          (file) => statSync(join(import.meta.dirname, file)).mtimeMs > instance.launchedAt,
        );
        return changed ? `${changed} is newer than the instance` : null;
      },
    ],
    [
      'web app is built from the current code',
      `Run: ${script} rebuild-web`,
      async () => expectCurrentBuild(['web', 'packages'], instance.webBuiltAt),
    ],
  ];

  return Promise.all(
    checks.map(async ([name, next, findProblem]) => {
      const problem = await findProblem().catch((error: Error) => error.message);
      return problem ? { name, ok: false, problem, next } : { name, ok: true };
    }),
  );
}
