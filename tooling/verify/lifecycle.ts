import { execFile, spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { aspire, findAppHost, findCliProblem, readResourceLog, startAppHost, waitForResource } from './aspire.ts';
import { CliError, didYouMean, script } from './cli.ts';
import { accessToken, closeStudios, drive } from './client.ts';
import {
  type Instance,
  isRunning,
  localUrl,
  readInstance,
  repository,
  runFolder,
  type StartedProcess,
  studioPids,
  verifyFolder,
  webBuildFolder,
  writeInstance,
} from './instance.ts';

const run = promisify(execFile);
const maxBuffer = 64 * 1024 * 1024;
const progress = (text: string) => console.error(text);

export const addresses = ({ ports, evidence, dashboard }: Instance) => ({
  web: localUrl(ports.web),
  server: localUrl(ports.server),
  mailpit: localUrl(ports.mailpit),
  mongo: `mongodb://admin:verify@127.0.0.1:${ports.mongo}/dmtool?authSource=admin`,
  dashboard: dashboard ?? 'not started',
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

// A process that has died is reported at once with the end of its log, not after the whole wait.
async function waitForProcess(instance: Instance, name: string, what: string, isReady: () => Promise<boolean>) {
  const process = instance.processes.findLast((entry) => entry.name === name)!;
  let hasDied = false;
  await waitFor(what, async () => {
    hasDied = !isRunning(process);
    return hasDied || isReady();
  });
  if (hasDied) {
    const { path, lines } = await readLog(instance, name, 15);
    throw new CliError(`${what} has stopped:\n${lines.join('\n')}`, `The whole log: ${path}`);
  }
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

export async function buildStudio(instance: Instance) {
  await closeStudios(instance);
  const startedAt = Date.now();
  await build(instance, 'studio', 'npm', ['run', 'build', '--workspace=@lorewyrm/studio']);
  instance.studioBuiltAt = startedAt;
  writeInstance(instance);
}

async function preparePlugins(instance: Instance) {
  await build(instance, 'plugins', 'npm', ['run', 'plugins:fetch']);
  await build(instance, 'systems', 'npm', ['run', 'build:systems']);
}

async function startStack(instance: Instance) {
  const { ports } = instance;
  instance.serverBuiltAt = Date.now();
  const { appHostPid, dashboardUrl } = await startAppHost({
    'Parameters:web-client-secret': 'verify',
    'Parameters:mongo-password': 'verify',
    'Compendium:PackPath': join(repository, 'src/packages/plugin-api/fixtures/content-packs'),
    'Verify:Issuer': localUrl(ports.harness),
    'Verify:WebFolder': webBuildFolder,
    'Verify:WebPort': ports.web,
    'Verify:ServerPort': ports.server,
    'Verify:MongoPort': ports.mongo,
    'Verify:SmtpPort': ports.smtp,
    'Verify:MailpitPort': ports.mailpit,
  });
  instance.appHostPid = appHostPid;
  instance.dashboard = dashboardUrl;
  writeInstance(instance);
  await Promise.all(['server', 'web', 'mailpit'].map(waitForResource));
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
  await Promise.all([
    run('docker', ['info']).catch(() => {
      throw new CliError(
        'Docker does not answer. MongoDB and Mailpit run in containers.',
        'Start Docker, then launch again.',
      );
    }),
    findCliProblem().then((problem) => {
      if (problem) {
        throw new CliError(problem, `Run: ${script} setup`);
      }
    }),
  ]);
  const running = await findAppHost();
  if (running) {
    throw new CliError(
      `The AppHost of this checkout already runs (process ${running}), started by somebody else.`,
      'It may hold data of the person. Ask them to stop it, or launch in another worktree.',
    );
  }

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
  };
  mkdirSync(join(evidence, 'logs'), { recursive: true });
  writeInstance(instance);

  try {
    await startEverything(instance);
  } catch (error) {
    const logs = join(evidence, 'logs');
    const cleanupError = await cleanup(instance).then(
      () => null,
      (reason: Error) => reason,
    );
    const { message } = error as Error;
    if (cleanupError) {
      throw new CliError(
        `${message}\nStopping everything again failed too: ${cleanupError.message}`,
        `Run: ${script} cleanup\nThe logs: ${logs}`,
        { data: { logs } },
      );
    }
    // Not the advice of the error: its commands need an instance, and there is none any more.
    throw new CliError(`${message}\nEverything was stopped again.`, `Read the logs in ${logs}, then launch again.`, {
      data: { logs },
    });
  }
  instance.ready = true;
  writeInstance(instance);
  return instance;
}

async function startEverything(instance: Instance) {
  const { ports } = instance;
  const issuer = localUrl(ports.harness);

  start(instance, 'harness', {
    file: process.execPath,
    args: [
      join(import.meta.dirname, 'harness.ts'),
      String(ports.harness),
      String(ports.web),
      String(ports.mailpit),
      String(ports.server),
      instance.evidence,
    ],
  });

  progress('Building …');
  await Promise.all([
    preparePlugins(instance),
    buildWeb(instance),
    waitForProcess(instance, 'harness', 'The harness', answersOk(`${issuer}/.well-known/openid-configuration`)),
  ]);

  progress('Starting with Aspire …');
  await startStack(instance);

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
    const { ok, steps, pageErrors } = await drive(instance, {
      feature: 'launch',
      person: 'gm',
      surface: 'web',
      script: 'goto /\nsee button "Sign in"',
    });
    if (!ok) {
      throw new Error(`The sign-in page does not open: ${steps.at(-1)?.error ?? pageErrors.join('\n')}`);
    }
  };
  await Promise.all([seed(), openSignIn()]);
}

export async function rebuildServer(instance: Instance) {
  await preparePlugins(instance);
  const startedAt = Date.now();
  await aspire(['resource', 'server', 'rebuild']).catch((error: Error) => {
    throw new CliError(
      `The build of the server failed.\n${error.message.slice(-2000)}`,
      'Correct the code and run the command again. The server is stopped until the build passes.',
    );
  });
  await waitForResource('server');
  instance.serverBuiltAt = startedAt;
  writeInstance(instance);
}

// Usually closed by the harness. They only outlive it when it was killed.
function studioProcesses(): StartedProcess[] {
  const pids = existsSync(studioPids) ? (JSON.parse(readFileSync(studioPids, 'utf8')) as number[]) : [];
  return pids.map((pid) => ({ name: 'studio', pid, command: join(runFolder, 'studio') }));
}

export function planCleanup(instance: Instance) {
  return {
    processes: [...instance.processes, ...studioProcesses()].filter(isRunning).map(({ name, pid }) => ({ name, pid })),
    appHost: instance.appHostPid,
    deletes: runFolder,
    keeps: instance.evidence,
  };
}

export async function cleanup(instance: Instance) {
  await stopProcesses([...instance.processes, ...studioProcesses()]);
  const running = await findAppHost();
  // One that was started after ours by somebody else has another pid.
  if (running && (running === instance.appHostPid || !instance.appHostPid)) {
    const telemetry = join(instance.evidence, 'logs', 'aspire.zip');
    await aspire(['export', '--output', telemetry]).catch((error: Error) => progress(`No telemetry: ${error.message}`));
    await aspire(['stop', '--pid', String(running)]);
  }
  rmSync(runFolder, { recursive: true });
}

const resourceLogs = ['server', 'web', 'mongo', 'mailpit'];

export async function readLog(instance: Instance, name: string, lines: number) {
  const folder = join(instance.evidence, 'logs');
  const files = readdirSync(folder).map((file) => file.replace(/\.log$/, ''));
  const names = [...resourceLogs, ...files];
  if (!names.includes(name)) {
    throw new CliError(`There is no log "${name}".${didYouMean(name, names)}`, `Logs: ${names.join(', ')}`, {
      exitCode: 2,
    });
  }
  if (resourceLogs.includes(name)) {
    return { path: null, lines: (await readResourceLog(name, lines)).split('\n') };
  }
  const path = join(folder, `${name}.log`);
  return { path, lines: readFileSync(path, 'utf8').trimEnd().split('\n').slice(-lines) };
}
