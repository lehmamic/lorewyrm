import { execFile, execFileSync, spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { CliError, didYouMean, script } from './cli.ts';
import { accessToken, drive } from './client.ts';
import {
  type Instance,
  isRunning,
  localUrl,
  readInstance,
  repository,
  runFolder,
  type StartedProcess,
  verifyFolder,
  webBuildFolder,
  writeInstance,
} from './instance.ts';

const run = promisify(execFile);
const maxBuffer = 64 * 1024 * 1024;
const progress = (text: string) => console.error(text);

export const addresses = ({ ports, evidence }: Instance) => ({
  web: localUrl(ports.web),
  server: localUrl(ports.server),
  mailpit: localUrl(ports.mailpit),
  mongo: `mongodb://127.0.0.1:${ports.mongo}/dmtool`,
  evidence,
});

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
    throw new CliError(
      `The build "${name}" failed.\n${(stdout + stderr || message).slice(-2000).trim()}`,
      `Correct the code and run the command again. The whole log: ${log}`,
      { data: { log } },
    );
  }
}

export async function buildWeb(instance: Instance) {
  const startedAt = Date.now();
  await build(instance, 'relay', 'npm', ['run', 'relay']);
  const vite = join(repository, 'node_modules/vite/bin/vite.js');
  const folders = [join(repository, 'src/web'), '--outDir', webBuildFolder, '--emptyOutDir'];
  await build(instance, 'web', process.execPath, [vite, 'build', ...folders]);
  instance.webBuiltAt = startedAt;
  writeInstance(instance);
}

async function buildServer(instance: Instance) {
  const startedAt = Date.now();
  // The server copies the built rule plugins, so they come first.
  await build(instance, 'systems', 'npm', ['run', 'build:systems']);
  await build(instance, 'server', 'dotnet', ['build', 'src/DmTool.Server', '-clp:ErrorsOnly']);
  instance.serverBuiltAt = startedAt;
  writeInstance(instance);
}

function startServer(instance: Instance) {
  const { ports } = instance;
  const issuer = localUrl(ports.harness);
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
}

async function stopProcesses(processes: StartedProcess[]) {
  const running = processes.filter(isRunning);
  for (const { pid } of running) {
    process.kill(-pid, 'SIGTERM');
  }
  await waitFor('The end of the processes', async () => !running.some(isRunning), 10).catch(() => {
    for (const { pid } of running.filter(isRunning)) {
      process.kill(-pid, 'SIGKILL');
    }
  });
}

async function startContainer(instance: Instance, name: string, args: string[]) {
  const container = `lorewyrm-verify-${instance.id}-${name}`;
  // Recorded before it exists, so that cleanup also finds it after an interrupted launch.
  instance.containers.push(container);
  writeInstance(instance);
  await run('docker', ['run', '--detach', '--name', container, ...args]);
}

export async function launch(): Promise<Instance> {
  if (readInstance()) {
    throw new CliError(
      'This checkout already has an instance.',
      `Keep using it: ${script} doctor\nOr replace it: ${script} cleanup`,
    );
  }
  if (!existsSync(join(repository, 'node_modules'))) {
    throw new CliError('node_modules is missing.', `Run: ${script} setup`);
  }
  await run('docker', ['info']).catch(() => {
    throw new CliError(
      'Docker does not answer. MongoDB and Mailpit run in containers.',
      'Start Docker, then launch again.',
    );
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
    launchedAt: Date.now(),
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
    await cleanup(instance);
    throw new CliError(
      `${(error as Error).message}\nEverything was stopped again.`,
      error instanceof CliError ? error.next : `Read the logs in ${join(evidence, 'logs')}, then launch again.`,
      { data: { logs: join(evidence, 'logs') } },
    );
  }
  instance.ready = true;
  writeInstance(instance);
  return instance;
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

  progress('Building …');
  const results = await Promise.allSettled([
    buildServer(instance),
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

  progress('Starting …');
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

  startServer(instance);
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

  progress('Seeding and opening the sign-in page …');
  const seed = async () => {
    const env = {
      ...process.env,
      LOREWYRM_API_URL: localUrl(ports.server),
      DMTOOL_ACCESS_TOKEN: await accessToken(instance, 'gm'),
    };
    const { stdout } = await run('npm', ['run', 'import:seed'], { cwd: repository, env, maxBuffer });
    appendFileSync(join(instance.evidence, 'logs', 'seed.log'), stdout);
  };
  const openSignIn = async () => {
    const { ok, steps, pageErrors } = await drive(instance, 'launch', 'gm', 'goto /\nsee button "Sign in"');
    if (!ok) {
      throw new Error(`The sign-in page does not open: ${steps.at(-1)?.error ?? pageErrors.join('\n')}`);
    }
  };
  await Promise.all([seed(), openSignIn()]);
}

export async function rebuildServer(instance: Instance) {
  // Stopped before the build, because the build replaces the files the server has loaded.
  await stopProcesses(instance.processes.filter(({ name }) => name === 'server'));
  instance.processes = instance.processes.filter(({ name }) => name !== 'server');
  writeInstance(instance);
  await buildServer(instance).catch((error: CliError) => {
    throw new CliError(`${error.message}\nThe server is stopped until the build passes.`, error.next, {
      data: error.data,
    });
  });
  startServer(instance);
  await waitFor('The server', answersOk(`${localUrl(instance.ports.server)}/health`)).catch((error: Error) => {
    throw new CliError(error.message, `Look at: ${script} logs server`);
  });
}

export function planCleanup(instance: Instance) {
  return {
    processes: instance.processes.filter(isRunning).map(({ name, pid }) => ({ name, pid })),
    containers: instance.containers,
    deletes: runFolder,
    keeps: instance.evidence,
  };
}

export async function cleanup(instance: Instance) {
  await stopProcesses(instance.processes);
  if (instance.containers.length > 0) {
    execFileSync('docker', ['rm', '--force', '--volumes', ...instance.containers], { stdio: 'ignore' });
  }
  rmSync(runFolder, { recursive: true });
}

export function readLog(instance: Instance, name: string, lines: number) {
  const folder = join(instance.evidence, 'logs');
  const names = readdirSync(folder).map((file) => file.replace(/\.log$/, ''));
  if (!names.includes(name)) {
    throw new CliError(`There is no log "${name}".${didYouMean(name, names)}`, `Logs: ${names.join(', ')}`, {
      exitCode: 2,
    });
  }
  const path = join(folder, `${name}.log`);
  return { path, lines: readFileSync(path, 'utf8').trimEnd().split('\n').slice(-lines) };
}
