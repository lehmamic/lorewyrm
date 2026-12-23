// Started by "verify.ts launch": serves the local sign-in and keeps one browser context per person open between drives.
import { appendFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

import { type Browser, chromium, type Page } from '@playwright/test';

import { localUrl } from './instance.ts';
import { createIssuer, parsePerson, type Person, readBody } from './issuer.ts';
import { createRecorder, type Recorder } from './recorder.ts';
import { type DriveReport, renderReport } from './report.ts';
import { parseSteps, runSteps } from './steps.ts';

type Session = { page: Page; recorder: Recorder };
type DriveRequest = { person: string; feature: string; script: string };

const [port, webPort, mailPort] = process.argv.slice(2, 5).map(Number) as [number, number, number];
const evidence = process.argv[5]!;
const webUrl = localUrl(webPort);
const mailUrl = localUrl(mailPort);
const issuer = createIssuer(localUrl(port));
const sessions = new Map<Person, Promise<Session>>();
let browser: Promise<Browser> | undefined;

async function openSession(): Promise<Session> {
  browser ??= chromium.launch({ handleSIGTERM: true });
  const context = await (await browser).newContext({ locale: 'en-US', viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  return { page, recorder: createRecorder(page) };
}

async function drive({ person: name, feature, script }: DriveRequest) {
  const person = parsePerson(name);
  const steps = parseSteps(script);
  const session = sessions.get(person) ?? openSession();
  sessions.set(person, session);
  const { page, recorder } = await session;

  const folder = join(evidence, feature);
  mkdirSync(folder, { recursive: true });
  const results = await runSteps({ page, recorder, person, webUrl, mailUrl, folder }, steps);
  const pageErrors = recorder.takeErrors();
  const report: DriveReport = {
    ok: results.every(({ ok }) => ok) && pageErrors.length === 0,
    person,
    feature,
    evidence: folder,
    url: page.url(),
    steps: results,
    pageErrors,
  };
  appendFileSync(join(folder, 'transcript.txt'), `${new Date().toISOString()}\n${renderReport(report)}\n`);
  return report;
}

// Why: two drives as the same person share one page, so they run one after the other.
const queues = new Map<string, Promise<unknown>>();

const server = createServer((request, response) => {
  const answer = async () => {
    const url = new URL(request.url ?? '/', localUrl(port));
    if (url.pathname === '/verify/token') {
      response.end(issuer.accessToken(parsePerson(url.searchParams.get('person') ?? '')));
    } else if (url.pathname === '/verify/drive' && request.method === 'POST') {
      const body = JSON.parse(await readBody(request)) as DriveRequest;
      const result = (queues.get(body.person) ?? Promise.resolve()).then(() => drive(body));
      queues.set(
        body.person,
        result.catch(() => undefined),
      );
      response.end(JSON.stringify(await result));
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
  void Promise.resolve(browser)
    .then((opened) => opened?.close())
    .finally(() => process.exit(0));
});
