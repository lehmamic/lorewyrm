import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { createApi } from './api.ts';
import { describeResources } from './aspire.ts';
import { script } from './cli.ts';
import { accessToken } from './client.ts';
import { type Instance, isRunning, localUrl, repository } from './instance.ts';

type Check = [name: string, next: string, findProblem: () => Promise<string | null>];
export type CheckResult = { name: string; ok: boolean; problem?: string; next?: string };

const replace = `Run: ${script} cleanup, then: ${script} launch`;
const followsServer = `Repair the FAIL above first. When there is none: ${replace}`;
const serverLog = `Look at: ${script} logs server`;

// The harness has loaded these at its start, with everything they import.
export function findImports(file: string, found = new Set<string>()): Set<string> {
  if (!found.has(file)) {
    found.add(file);
    for (const [, name] of readFileSync(join(import.meta.dirname, file), 'utf8').matchAll(/from '\.\/([\w-]+\.ts)'/g)) {
      findImports(name!, found);
    }
  }
  return found;
}

export function findNewerFile(folder: string, builtAt: number): string | null {
  const ignored = new Set(['bin', 'obj', 'dist', 'out', 'release', 'node_modules', '__generated__', '.swc']);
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
  const { ports, processes } = instance;
  const resources = describeResources();
  // Each check that needs it reports the error.
  resources.catch(() => undefined);
  const api = createApi(localUrl(ports.server), (person) => accessToken(instance, person));
  const checks: Check[] = [
    ['launch finished', replace, async () => (instance.ready ? null : 'it was interrupted')],
    [
      'harness runs',
      replace,
      async () => (processes.every(isRunning) ? null : 'its process is gone, see logs/harness.log'),
    ],
    ...['server', 'web', 'mongo', 'mailpit'].map((name): Check => [
      `${name} runs in Aspire`,
      name === 'server' ? `Run: ${script} rebuild-server` : replace,
      async () => {
        const resource = (await resources).find(({ displayName }) => displayName === name);
        const state = `${resource?.state ?? 'missing'}, ${resource?.healthStatus ?? 'no health'}`;
        return state === 'Running, Healthy' ? null : `it is ${state}`;
      },
    ]),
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
        const { text } = await api.graphql('gm', '{ myCampaigns { name } }');
        return text.includes('The Dimming Lamps') ? null : text;
      },
    ],
    [
      'MCP answers and has tools',
      followsServer,
      async () => ((await api.mcp('gm').listTools()).length > 0 ? null : 'it lists no tool'),
    ],
    [
      'server is built from the current code',
      `Run: ${script} rebuild-server`,
      async () => {
        const folders = [
          'DmTool.Domain',
          'DmTool.Application',
          'DmTool.Infrastructure',
          'DmTool.Server',
          'DmTool.AppHost',
          'systems',
        ];
        return expectCurrentBuild(folders, instance.serverBuiltAt);
      },
    ],
    [
      'harness runs the current scripts',
      replace,
      async () => {
        const changed = [...findImports('harness.ts')].find(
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
    [
      'Studio is built from the current code, or not used yet',
      `Run: ${script} rebuild-studio`,
      async () =>
        instance.studioBuiltAt === undefined
          ? null
          : expectCurrentBuild(['studio', 'packages'], instance.studioBuiltAt),
    ],
  ];

  return Promise.all(
    checks.map(async ([name, next, findProblem]) => {
      const problem = await findProblem().catch((error: Error) => error.message);
      return problem ? { name, ok: false, problem, next } : { name, ok: true };
    }),
  );
}
