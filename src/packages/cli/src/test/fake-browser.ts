import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { temporaryFolder } from './fixtures.ts';

export type FakeBrowserScript = {
  tabs?: string[];
  tabsAt?: Record<number, string[]>;
  loadingPolls?: number;
  height?: number;
  failure?: string;
  problem?: string;
  // The steps of an open workflow, shownStep replaces the step the address asks for.
  steps?: string[];
  shownStep?: string;
};

const program = `
const { createReadStream, writeFileSync, appendFileSync } = require('node:fs');
const script = SCRIPT;
const record = RECORD;
const profile = process.argv.find((argument) => argument.startsWith('--user-data-dir=')).slice(16);
appendFileSync(record, JSON.stringify({ arguments: process.argv.slice(2), profile }) + '\\n');
const pages = new Map();
let targets = 0;
let buffer = '';
const send = (message) => writeFileSync(4, JSON.stringify(message) + '\\0');

function workflowOf(address) {
  const asked = new URL(address).searchParams;
  const id = asked.get('workflow');
  if (!id || !script.steps) return null;
  const step = script.shownStep ?? asked.get('step') ?? script.steps[0];
  return { id, step, steps: script.steps.map((name) => ({ id: name, label: name })) };
}

async function answer({ id, method, params, sessionId }) {
  appendFileSync(record, JSON.stringify({ method, params, sessionId }) + '\\n');
  const page = pages.get(sessionId) ?? { polls: 0 };
  let result = {};
  if (method === 'Target.createTarget') result = { targetId: 'target-' + ++targets };
  if (method === 'Target.attachToTarget') {
    result = { sessionId: params.targetId };
    pages.set(params.targetId, { polls: 0 });
  }
  if (method === 'Emulation.setDeviceMetricsOverride') page.width = params.width;
  if (method === 'Page.navigate') {
    page.url = params.url;
    if (script.problem) {
      await fetch(new URL('/problems', params.url), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: 1, operation: 'deriveStats', detail: script.problem }),
      });
    }
  }
  if (method === 'Runtime.evaluate' && params.expression.startsWith('window.')) {
    page.polls += 1;
    const report = script.failure
      ? { kind: 'failed', message: script.failure }
      : page.polls > (script.loadingPolls ?? 0)
        ? { kind: 'ready', tabs: script.tabsAt?.[page.width] ?? script.tabs ?? [], workflow: workflowOf(page.url) }
        : { kind: 'loading' };
    result = { result: { value: report } };
  }
  if (method === 'Page.getLayoutMetrics') result = { cssContentSize: { height: script.height ?? 1234.5 } };
  if (method === 'Page.captureScreenshot') result = { data: Buffer.from(page.url).toString('base64') };
  send({ id, result });
  if (method === 'Browser.close') process.exit(0);
}

createReadStream(null, { fd: 3 }).on('data', (data) => {
  const messages = (buffer + data).split('\\0');
  buffer = messages.pop();
  messages.forEach((message) => answer(JSON.parse(message)));
});
`;

export type Asked = { method?: string; params?: Record<string, unknown>; arguments?: string[]; profile?: string };

export function fakeBrowser(script: FakeBrowserScript = {}): { path: string; asked: () => Asked[] } {
  const folder = temporaryFolder();
  const path = join(folder, 'chrome');
  const record = join(folder, 'asked.jsonl');
  const code = program.replace('SCRIPT', JSON.stringify(script)).replace('RECORD', JSON.stringify(record));
  writeFileSync(path, `#!${process.execPath}\n${code}`);
  chmodSync(path, 0o755);
  const asked = () =>
    existsSync(record)
      ? readFileSync(record, 'utf8')
          .trim()
          .split('\n')
          .map((line) => JSON.parse(line) as Asked)
      : [];
  return { path, asked };
}
