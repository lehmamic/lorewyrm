// Started by "verify.ts launch": serves the local sign-in and keeps one window per person open between drives.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

import { type Browser, chromium, type ElectronApplication } from '@playwright/test';

import { createApi } from './api.ts';
import type { Memory } from './api-steps.ts';
import { localUrl, runFolder, studioPids } from './instance.ts';
import { createIssuer, parsePerson, type Person, readBody } from './issuer.ts';
import { type DriveReport, renderReport } from './report.ts';
import { parseSteps, runSteps } from './steps.ts';
import { answerStudioRelease } from './studio-release.ts';
import { openStudioSurface } from './studio-surface.ts';
import { parseSurface, parseUpdate, type Surface, type SurfaceName } from './surface.ts';
import { openWebSurface } from './web-surface.ts';

type DriveRequest = { person: string; surface: string; update?: string; feature: string; script: string };
type OpenWindow = { surface: Surface; update?: string; close?: () => Promise<void> };

const [port, webPort, mailPort, serverPort] = process.argv.slice(2, 6).map(Number) as [number, number, number, number];
const evidence = process.argv[6]!;
const webUrl = localUrl(webPort);
const mailUrl = localUrl(mailPort);
const issuer = createIssuer(localUrl(port));
const api = createApi(localUrl(serverPort), (person) => issuer.accessToken(person), localUrl(port));
const memories = new Map<string, Memory>();
const windows = new Map<string, Promise<OpenWindow>>();
const lastFeatures = new WeakMap<Surface, string>();
const studios = new Set<ElectronApplication>();
let browser: Promise<Browser> | undefined;

// Electron leads a process group of its own, so "cleanup" needs its pid when this process dies without closing it.
const recordStudios = () =>
  writeFileSync(studioPids, JSON.stringify([...studios].map((studio) => studio.process().pid)));

async function openWindow(name: SurfaceName, person: Person, update?: string): Promise<OpenWindow> {
  if (name === 'web') {
    browser ??= chromium.launch({ handleSIGTERM: true });
    return { surface: await openWebSurface(await browser, person, webUrl) };
  }
  const { app, surface } = await openStudioSurface({
    person,
    issuer: localUrl(port),
    serverUrl: localUrl(serverPort),
    webUrl,
    userData: join(runFolder, 'studio', person),
    downloads: join(evidence, 'studio-files'),
    log: join(evidence, 'logs', 'studio.log'),
    update,
  });
  studios.add(app);
  recordStudios();
  app.on('close', () => {
    studios.delete(app);
    windows.delete(`studio:${person}`);
    recordStudios();
  });
  return { surface, update, close: () => app.close() };
}

const closeStudios = () => Promise.all([...studios].map((studio) => studio.close()));

async function findSurface(name: SurfaceName, person: Person, update?: string): Promise<Surface> {
  const key = `${name}:${person}`;
  const existing = await windows.get(key);
  if (existing && existing.update !== update) {
    await existing.close?.();
    windows.delete(key);
  }
  const opening = windows.get(key) ?? openWindow(name, person, update);
  windows.set(key, opening);
  return opening.then(
    ({ surface }) => surface,
    (error: Error) => {
      windows.delete(key);
      throw error;
    },
  );
}

async function drive(request: DriveRequest) {
  const person = parsePerson(request.person);
  const name = parseSurface(request.surface);
  const update = parseUpdate(request.update, name);
  const steps = parseSteps(request.script, name);
  const surface = steps.some(({ needsPage }) => needsPage) ? await findSurface(name, person, update) : undefined;
  if (surface) {
    if (lastFeatures.get(surface) !== request.feature) {
      await surface.setOffline(false);
    }
    lastFeatures.set(surface, request.feature);
    await surface.beforeDrive?.();
  }
  const memory = memories.get(request.feature) ?? { kept: new Map() };
  memories.set(request.feature, memory);

  const folder = join(evidence, request.feature, name === 'web' ? '' : name);
  mkdirSync(folder, { recursive: true });
  const results = await runSteps({ surface, api, memory, person, mailUrl, folder }, steps);
  const pageErrors = surface?.recorder.takeErrors() ?? [];
  const report: DriveReport = {
    ok: results.every(({ ok }) => ok) && pageErrors.length === 0,
    person,
    surface: surface?.name ?? null,
    feature: request.feature,
    evidence: folder,
    url: surface?.page.url() ?? null,
    steps: results,
    pageErrors,
  };
  if (!report.ok) {
    await surface?.setOffline(false).catch((error: Error) => console.error(error));
  }
  appendFileSync(join(folder, 'transcript.txt'), `${new Date().toISOString()}\n${renderReport(report)}\n`);
  return report;
}

// Why: two drives as the same person share one window, so they run one after the other.
const queues = new Map<string, Promise<unknown>>();

const server = createServer((request, response) => {
  const answer = async () => {
    const url = new URL(request.url ?? '/', localUrl(port));
    const release = answerStudioRelease(url.pathname, localUrl(port));
    if (release) {
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(release));
    } else if (url.pathname === '/verify/token') {
      const guest = url.searchParams.get('guest') ?? undefined;
      response.end(issuer.accessToken(parsePerson(url.searchParams.get('person') ?? ''), guest));
    } else if (url.pathname === '/verify/drive' && request.method === 'POST') {
      const body = JSON.parse(await readBody(request)) as DriveRequest;
      const queue = `${body.surface}:${body.person}`;
      const result = (queues.get(queue) ?? Promise.resolve()).then(() => drive(body));
      queues.set(
        queue,
        result.catch(() => undefined),
      );
      response.end(JSON.stringify(await result));
    } else if (url.pathname === '/verify/close-studios' && request.method === 'POST') {
      await closeStudios();
      response.end();
    } else if (!(await issuer.handle(request, response))) {
      response.writeHead(404).end();
    }
  };
  answer().catch((error: Error) => {
    console.error(error);
    response.writeHead(500).end(error.message);
  });
});
server.listen(port, 'localhost', () => console.log(`Harness on ${localUrl(port)}`));

process.on('SIGTERM', () => {
  void Promise.allSettled([closeStudios(), Promise.resolve(browser).then((opened) => opened?.close())]).finally(() =>
    process.exit(0),
  );
});
