#!/usr/bin/env node
import { execFile, execFileSync, spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, relative } from 'node:path';
import { parseArgs, promisify } from 'node:util';

import {
  type Instance,
  isRunning,
  localUrl,
  readInstance,
  repository,
  requireInstance,
  runFolder,
  verifyFolder,
  webBuildFolder,
  writeInstance,
} from './instance.ts';

const usage = `Usage: node .claude/skills/verify/scripts/verify.ts <command>

  launch                                   builds and starts an isolated app with the sample content of seed/
  doctor                                   read-only: is this instance worth driving?
  rebuild-web                              builds the web app again after a change, the running app serves it at once
  drive <feature> [--as gm|player|admin]   runs the steps from stdin in the browser of that person
  journey <feature>                        runs every steps block of features/<feature>.md in order
  graphql <feature> <query> [variables] [--as …]
                                           asks the API directly, as a second view of what was stored
  token [--as …]                           prints an access token for MCP, the CLI or the import
  cleanup                                  stops what launch started and keeps the evidence`;

const run = promisify(execFile);
const maxBuffer = 64 * 1024 * 1024;

async function freePorts(count: number): Promise<number[]> {
  const servers = await Promise.all(
    Array.from({ length: count }, async () => {
      const server = createServer();
      await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
      return server;
    }),
  );
  const ports = servers.map((server) => (server.address() as { port: number }).port);
  await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
  return ports;
}

async function waitFor(what: string, isReady: () => Promise<boolean>, seconds = 60): Promise<void> {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    if (await isReady().catch(() => false)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`${what} is not ready after ${seconds} seconds.`);
}

const answersOk = (url: string) => async () => (await fetch(url)).ok;

function start(
  instance: Instance,
  name: string,
  { file, args, cwd = repository, env = {} }: { file: string; args: string[]; cwd?: string; env?: NodeJS.ProcessEnv },
) {
  const log = openSync(join(instance.evidence, 'logs', `${name}.log`), 'a');
  const child = spawn(file, args, {
    cwd,
    env: { ...process.env, ...env },
    detached: true,
    stdio: ['ignore', log, log],
  });
  child.unref();
  if (!child.pid) {
    throw new Error(`Could not start ${file}.`);
  }
  instance.processes.push({ name, pid: child.pid, command: args[0]! });
  writeInstance(instance);
}

async function build(instance: Instance, name: string, file: string, args: string[]) {
  const log = join(instance.evidence, 'logs', `build-${name}.log`);
  try {
    const { stdout, stderr } = await run(file, args, { cwd: repository, maxBuffer });
    appendFileSync(log, stdout + stderr);
  } catch (error) {
    const { stdout = '', stderr = '', message } = error as Error & { stdout?: string; stderr?: string };
    appendFileSync(log, `${message}\n${stdout}${stderr}`);
    throw new Error(`The build "${name}" failed, see ${log}\n${(stdout + stderr).slice(-2000)}`);
  }
}

async function buildWeb(instance: Instance) {
  const startedAt = Date.now();
  await build(instance, 'relay', 'npm', ['run', 'relay']);
  const vite = join(repository, 'node_modules/vite/bin/vite.js');
  const folders = [join(repository, 'src/web'), '--outDir', webBuildFolder, '--emptyOutDir'];
  await build(instance, 'web', process.execPath, [vite, 'build', ...folders]);
  instance.webBuiltAt = startedAt;
  writeInstance(instance);
}

async function startContainer(instance: Instance, name: string, args: string[]) {
  const container = `lorewyrm-verify-${instance.id}-${name}`;
  // Recorded before it exists, so that cleanup also finds it after an interrupted launch.
  instance.containers.push(container);
  writeInstance(instance);
  await run('docker', ['run', '--detach', '--name', container, ...args]);
}

async function launch() {
  if (readInstance()) {
    throw new Error('This checkout already has an instance. Run "doctor" to keep using it or "cleanup" to replace it.');
  }
  if (!existsSync(join(repository, 'node_modules'))) {
    throw new Error('node_modules is missing. Run: npm ci');
  }
  await run('docker', ['info']).catch(() => {
    throw new Error('Docker does not answer. MongoDB and Mailpit run in containers, so start Docker first.');
  });

  const id = new Date().toISOString().replaceAll(/[-:]/g, '').slice(0, 15).replace('T', '-');
  const [harness, server, web, mongo, smtp, mailpit] = (await freePorts(6)) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const ports = { harness, server, web, mongo, smtp, mailpit };
  const evidence = join(verifyFolder, 'evidence', id);
  const instance: Instance = {
    id,
    serverBuiltAt: Date.now(),
    webBuiltAt: Date.now(),
    ready: false,
    evidence,
    ports,
    processes: [],
    containers: [],
  };
  mkdirSync(join(evidence, 'logs'), { recursive: true });
  writeInstance(instance);

  try {
    await startEverything(instance);
  } catch (error) {
    await cleanup();
    throw new Error(`${(error as Error).message}\nEverything was stopped again. Logs: ${join(evidence, 'logs')}`);
  }
  instance.ready = true;
  writeInstance(instance);
  console.log(`Ready: ${localUrl(web)}\nEvidence: ${evidence}`);
}

async function startEverything(instance: Instance) {
  const { ports } = instance;
  const scripts = join(repository, '.claude/skills/verify/scripts');
  const issuer = localUrl(ports.harness);

  start(instance, 'harness', {
    file: process.execPath,
    args: [
      join(scripts, 'harness.ts'),
      String(ports.harness),
      String(ports.web),
      String(ports.mailpit),
      instance.evidence,
    ],
  });

  console.log('Building …');
  const buildServer = async () => {
    // The server copies the built rule plugins, so they come first.
    await build(instance, 'systems', 'npm', ['run', 'build:systems']);
    await build(instance, 'server', 'dotnet', ['build', 'src/DmTool.Server', '-clp:ErrorsOnly']);
  };
  const results = await Promise.allSettled([
    buildServer(),
    buildWeb(instance),
    startContainer(instance, 'mongo', [
      '--publish',
      `127.0.0.1:${ports.mongo}:27017`,
      '--tmpfs',
      '/data/db',
      'mongo:8',
    ]),
    startContainer(instance, 'mailpit', [
      '--publish',
      `127.0.0.1:${ports.smtp}:1025`,
      '--publish',
      `127.0.0.1:${ports.mailpit}:8025`,
      'axllent/mailpit:v1.21',
    ]),
  ]);
  const failed = results.find((result) => result.status === 'rejected');
  if (failed) {
    throw failed.reason;
  }

  console.log('Starting …');
  const ping = [
    'exec',
    `lorewyrm-verify-${instance.id}-mongo`,
    'mongosh',
    '--quiet',
    '--eval',
    'db.adminCommand("ping")',
  ];
  await Promise.all([
    waitFor('MongoDB', async () => (await run('docker', ping)).stdout.includes('ok: 1')),
    waitFor('Mailpit', answersOk(`${localUrl(ports.mailpit)}/api/v1/messages`)),
    waitFor('The harness', answersOk(`${issuer}/.well-known/openid-configuration`)),
  ]);

  const serverFolder = join(repository, 'src/DmTool.Server');
  start(instance, 'server', {
    file: 'dotnet',
    args: [join(serverFolder, 'bin/Debug/net10.0/DmTool.Server.dll')],
    cwd: serverFolder,
    env: {
      ASPNETCORE_ENVIRONMENT: 'Development',
      ASPNETCORE_URLS: localUrl(ports.server),
      ConnectionStrings__dmtool: `mongodb://127.0.0.1:${ports.mongo}/dmtool`,
      ConnectionStrings__mail: `Endpoint=smtp://localhost:${ports.smtp};From=noreply@lorewyrm.local`,
      App__PublicUrl: localUrl(ports.web),
      Compendium__PackPath: join(repository, 'src/packages/plugin-api/fixtures/content-packs'),
      Authentication__Keycloak__Authority: issuer,
      Authentication__Keycloak__WebClientSecret: 'verify',
      Authentication__Schemes__Bearer__RequireHttpsMetadata: 'false',
      Authentication__Schemes__Bearer__ValidIssuer: issuer,
      Authentication__Schemes__Bearer__ValidAudiences__0: 'lorewyrm-api',
      Authentication__Schemes__OpenIdConnect__RequireHttpsMetadata: 'false',
    },
  });
  start(instance, 'web', {
    file: process.execPath,
    args: [
      join(repository, 'node_modules/vite/bin/vite.js'),
      'preview',
      '--outDir',
      webBuildFolder,
      '--port',
      String(ports.web),
      '--strictPort',
    ],
    cwd: join(repository, 'src/web'),
    env: { services__server__http__0: localUrl(ports.server) },
  });
  await Promise.all([
    waitFor('The server', answersOk(`${localUrl(ports.server)}/health`)),
    waitFor('The web app', answersOk(localUrl(ports.web))),
  ]);

  console.log('Seeding and opening the sign-in page …');
  const seed = async () => {
    const env = {
      ...process.env,
      LOREWYRM_API_URL: localUrl(ports.server),
      DMTOOL_ACCESS_TOKEN: await token(instance, 'gm'),
    };
    const { stdout } = await run('npm', ['run', 'import:seed'], { cwd: repository, env, maxBuffer });
    appendFileSync(join(instance.evidence, 'logs', 'seed.log'), stdout);
  };
  await Promise.all([seed(), driveSteps(instance, 'launch', 'gm', 'goto /\nsee button "Sign in"')]);
}

async function token({ ports }: Instance, person: string): Promise<string> {
  const response = await fetch(`${localUrl(ports.harness)}/verify/token?person=${encodeURIComponent(person)}`);
  const text = await response.text();
  if (!response.ok) {
    throw new Error(text);
  }
  return text;
}

async function driveSteps({ ports }: Instance, feature: string, person: string, script: string): Promise<string> {
  if (!/^[\w-]+$/.test(feature)) {
    throw new Error('Name the feature with letters, digits, "-" and "_" only, it becomes the evidence folder.');
  }
  const response = await fetch(`${localUrl(ports.harness)}/verify/drive`, {
    method: 'POST',
    body: JSON.stringify({ feature, person, script }),
  });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  const { isOk, output } = (await response.json()) as { isOk: boolean; output: string };
  if (!isOk) {
    throw new Error(output);
  }
  return output;
}

async function journey(feature: string) {
  const path = join(repository, '.claude/skills/verify/features', `${feature}.md`);
  const blocks = [...readFileSync(path, 'utf8').matchAll(/^```steps (\w+)\n(.*?)^```$/gms)];
  if (blocks.length === 0) {
    throw new Error(`${path} has no steps block.`);
  }
  for (const [, person, script] of blocks) {
    console.log(await driveSteps(requireInstance(), feature, person!, script!));
  }
  console.log(`Journey "${feature}" passed: ${blocks.length} blocks.`);
}

async function askApi(instance: Instance, person: string, query: string, variables: object = {}) {
  const response = await fetch(`${localUrl(instance.ports.server)}/graphql`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await token(instance, person)}` },
    body: JSON.stringify({ query, variables }),
  });
  const answer = (await response.json()) as { data?: Record<string, unknown>; errors?: unknown[] };
  return { answer, isOk: response.ok && !answer.errors };
}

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

function expectCurrentBuild(folders: string[], builtAt: number, remedy: string): string | null {
  for (const folder of folders) {
    const newer = findNewerFile(join(repository, 'src', folder), builtAt);
    if (newer) {
      return `${relative(repository, newer)} is newer than the build, run ${remedy}`;
    }
  }
  return null;
}

async function doctor() {
  const instance = requireInstance();
  const { ports, processes, containers } = instance;
  const checks: [string, () => Promise<string | null>][] = [
    ['launch finished', async () => (instance.ready ? null : 'it was interrupted')],
    ...processes.map(({ name, pid, command }): [string, () => Promise<string | null>] => [
      `${name} runs and owns its port`,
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
      async () => {
        const { stdout } = await run('docker', ['inspect', '--format', '{{.State.Running}}', ...containers]);
        return containers.length === 2 && !stdout.includes('false') ? null : 'MongoDB or Mailpit has stopped';
      },
    ],
    [
      'server is healthy through the web app',
      async () => {
        const health = await fetch(`${localUrl(ports.server)}/health`);
        const signedOut = await fetch(`${localUrl(ports.web)}/bff/user`);
        return health.ok && signedOut.status === 401 ? null : `/health ${health.status}, /bff/user ${signedOut.status}`;
      },
    ],
    [
      'sign-in goes to the local issuer',
      async () => {
        const response = await fetch(`${localUrl(ports.web)}/bff/login`, { redirect: 'manual' });
        const location = response.headers.get('location') ?? `status ${response.status}`;
        return location.startsWith(`${localUrl(ports.harness)}/`) ? null : `it goes to ${location}`;
      },
    ],
    [
      'token works and the seed is there',
      async () => {
        const { answer, isOk } = await askApi(instance, 'gm', '{ myCampaigns { name } }');
        return isOk && JSON.stringify(answer).includes('The Dimming Lamps') ? null : JSON.stringify(answer);
      },
    ],
    [
      'server is built from the current code',
      async () => {
        const folders = ['DmTool.Domain', 'DmTool.Application', 'DmTool.Infrastructure', 'DmTool.Server', 'systems'];
        return expectCurrentBuild(folders, instance.serverBuiltAt, '"cleanup" and "launch"');
      },
    ],
    [
      'web app is built from the current code',
      async () => expectCurrentBuild(['web', 'packages'], instance.webBuiltAt, '"rebuild-web"'),
    ],
  ];

  const results = await Promise.all(
    checks.map(async ([name, check]) => ({ name, problem: await check().catch((error: Error) => error.message) })),
  );
  for (const { name, problem } of results) {
    console.log(problem ? `FAIL ${name}: ${problem}` : `ok   ${name}`);
  }
  console.log(`
Web       ${localUrl(ports.web)}
Server    ${localUrl(ports.server)}
Mailpit   ${localUrl(ports.mailpit)}
MongoDB   mongodb://127.0.0.1:${ports.mongo}/dmtool
Evidence  ${instance.evidence}`);
  if (results.some(({ problem }) => problem)) {
    process.exitCode = 1;
  }
}

async function cleanup() {
  const instance = readInstance();
  if (!instance) {
    console.log('Nothing to clean up.');
    return;
  }
  const running = instance.processes.filter(isRunning);
  for (const { pid } of running) {
    process.kill(-pid, 'SIGTERM');
  }
  await waitFor('The end of the processes', async () => !running.some(isRunning), 10).catch(() => {
    for (const { pid } of running.filter(isRunning)) {
      process.kill(-pid, 'SIGKILL');
    }
  });
  if (instance.containers.length > 0) {
    execFileSync('docker', ['rm', '--force', '--volumes', ...instance.containers], { stdio: 'ignore' });
  }
  rmSync(runFolder, { recursive: true });
  console.log(`Stopped. Evidence stays in ${instance.evidence}`);
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { as: { type: 'string', default: 'gm' } },
  });
  const [command, feature, query, variables] = positionals;

  switch (command) {
    case 'launch':
      return launch();
    case 'rebuild-web':
      await buildWeb(requireInstance());
      return console.log('Built. Start the next drive with "reload" or "goto".');
    case 'doctor':
      return doctor();
    case 'cleanup':
      return cleanup();
    case 'token':
      return console.log(await token(requireInstance(), values.as));
    case 'drive':
      if (feature) {
        return console.log(await driveSteps(requireInstance(), feature, values.as, readFileSync(0, 'utf8')));
      }
      break;
    case 'journey':
      if (feature) {
        return journey(feature);
      }
      break;
    case 'graphql':
      if (feature && query) {
        const instance = requireInstance();
        const { answer, isOk } = await askApi(
          instance,
          values.as,
          query,
          variables ? (JSON.parse(variables) as object) : {},
        );
        const output = JSON.stringify(answer, null, 2);
        mkdirSync(join(instance.evidence, feature), { recursive: true });
        appendFileSync(join(instance.evidence, feature, 'graphql.txt'), `--- as ${values.as}\n${query}\n${output}\n`);
        console.log(output);
        process.exitCode = isOk ? 0 : 1;
        return;
      }
      break;
  }
  console.error(usage);
  process.exitCode = 2;
}

try {
  await main();
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
