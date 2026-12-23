import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { type Browser, chromium, type Page } from '@playwright/test';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createApi } from './api.ts';
import type { Recorder } from './recorder.ts';
import { renderReport } from './report.ts';
import { parseSteps, runSteps } from './steps.ts';
import type { Surface } from './surface.ts';
import { createWebSurface } from './web-surface.ts';

const html = `<!doctype html><title>Test page</title><h1>Camp</h1>
  <section aria-label="Left"><button onclick="result.textContent = 'left'">Open</button></section>
  <section aria-label="Right"><button onclick="result.textContent = 'right'">Open</button></section>
  <label>Name <input id="name"></label>
  <button onclick="file.click()">Choose</button><input id="file" type="file" hidden onchange="result.textContent = file.files[0].name">
  <button onclick="fetch('/slow', { method: 'POST', body: JSON.stringify({ query: 'query slowQuery { a }' }) }).then(() => { result.textContent = 'loaded' })">Load</button>
  <button onclick="setTimeout(() => fetch('/slow').then(() => { result.textContent = 'late' }), 200)">Later</button>
  <button onclick="result.textContent = 'saved'; fetch('/slow').then(() => fetch('/save'))">Save</button>
  <button onclick="setInterval(() => fetch('/fast'), 100)">Loop</button>
  <button onclick="console.warn('careful')">Warn</button>
  <button onclick="fetch('/broken')">Break</button>
  <button onmouseenter="result.textContent = 'hovered'">Hover</button>
  <ol>${['One', 'Two', 'Three'].map((name) => `<li ondragover="event.preventDefault()" ondrop="const box = this.getBoundingClientRect(); result.textContent = event.dataTransfer.getData('text') + (event.clientY > box.top + box.height / 2 ? ' after ' : ' before ') + '${name}'"><span draggable="true" ondragstart="event.dataTransfer.setData('text', '${name}')">::</span> <button>${name}</button></li>`).join('')}</ol>
  <p id="result" role="status"></p>`;

let browser: Browser;
let server: Server;
let webUrl: string;
let folder: string;
let page: Page;
let recorder: Recorder;
let surface: Surface;
let saves = 0;

beforeAll(async () => {
  browser = await chromium.launch();
  server = createServer((request, response) => {
    if (request.url === '/save') {
      saves += 1;
    }
    if (request.url === '/slow') {
      setTimeout(() => response.end('{}'), 700);
    } else {
      response.writeHead(request.url === '/broken' ? 500 : 200, { 'content-type': 'text/html' }).end(html);
    }
  });
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
  webUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
}, 30_000);

afterAll(async () => {
  await browser?.close();
  server?.close();
});

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'verify-steps-'));
  page = await (await browser.newContext()).newPage();
  surface = createWebSurface(page, 'gm', webUrl);
  recorder = surface.recorder;
});

afterEach(async () => {
  await page.context().close();
  rmSync(folder, { recursive: true });
});

async function run(...lines: string[]) {
  const context = {
    surface,
    api: createApi(webUrl, () => ''),
    memory: { kept: new Map() },
    person: 'gm' as const,
    mailUrl: '',
    folder,
  };
  const steps = await runSteps(context, parseSteps(lines.join('\n')));
  const ok = steps.every((step) => step.ok);
  const report = {
    ok,
    person: 'gm',
    surface: 'web',
    feature: 'test',
    evidence: folder,
    url: page.url(),
    steps,
    pageErrors: [],
  };
  return { isOk: ok, steps, output: renderReport(report) };
}

describe('steps in a browser', () => {
  it('finds an element inside another one and by role alone', async () => {
    const { isOk, output } = await run('goto /', 'click in region "Right" button "Open"', 'text status ="right"');
    expect(output).not.toContain('FAIL');
    expect(isOk).toBe(true);
  });

  it('fails when a name matches several elements, and keeps a picture', async () => {
    const { isOk, output, steps } = await run('goto /', 'click button "Open"', 'info');
    expect(steps.at(-1)?.next).toMatch(/Several elements match/);
    expect(isOk).toBe(false);
    expect(output).toContain('strict mode violation');
    expect(output).not.toContain('ok   info');
    expect(existsSync(join(folder, 'failure.png'))).toBe(true);
  });

  it('drags a row by its handle to the far side of the other one', async () => {
    const { output } = await run(
      'goto /',
      'drag button "One" onto button "Three"',
      'text status "One after Three"',
      'drag button "Three" onto button "One"',
      'text status "Three before One"',
    );
    expect(output).not.toContain('FAIL');
  });

  it('fills, hovers and uploads', async () => {
    const path = join(folder, 'map.txt');
    writeFileSync(path, 'x');
    const { output } = await run(
      'goto /',
      'fill textbox "Name" "Greta"',
      'value textbox "Name" "Greta"',
      'hover button "Hover"',
      'text status "hovered"',
      `upload button "Choose" ${JSON.stringify(path)}`,
      'text status "map.txt"',
    );
    expect(output).not.toContain('FAIL');
  });

  it('describes the page and evaluates an expression', async () => {
    const { output } = await run('goto /', 'info', 'eval "document.forms.length"');
    expect(output).toContain('title "Test page", h1 ["Camp"], 0 open dialogs');
    expect(output).toContain('\n0\n');
  });

  it('settles only after the data has arrived, and lists the request', async () => {
    const { output, steps } = await run(
      'goto /',
      'click button "Load"',
      'settle',
      'eval "result.textContent"',
      'network',
    );
    expect(output).toContain('"loaded"');
    expect(output).toMatch(/200 \d+ ms POST \/slow slowQuery/);
    expect(steps.at(-1)?.data).toEqual([
      { result: '200', milliseconds: expect.any(Number), method: 'POST', path: '/slow', operation: 'slowQuery' },
    ]);
  });

  it('settles after a request that starts a moment after the click', async () => {
    await run('goto /', 'settle');
    await page.waitForTimeout(600);
    expect((await run('click button "Later"', 'settle', 'eval "result.textContent"')).output).toContain('"late"');
  });

  it('reloads only after everything is stored that the page already shows', async () => {
    const { isOk } = await run('goto /', 'click button "Save"', 'see text "saved"', 'reload');
    expect(isOk).toBe(true);
    expect(saves).toBe(1);
  });

  it('does not settle on a page that never stops loading', async () => {
    const { isOk, output } = await run('goto /', 'click button "Loop"', 'settle');
    expect(isOk).toBe(false);
    expect(output).toMatch(/still loads data[\s\S]*GET \/fast/);
  }, 20_000);

  it('lists console and failed requests once, and keeps errors for the result of the drive', async () => {
    const { output } = await run(
      'goto /',
      'click button "Warn"',
      'click button "Break"',
      'settle',
      'console',
      'network',
    );
    expect(output).toContain('warning: careful');
    expect(output).toMatch(/500 \d+ ms GET \/broken/);
    expect(recorder.takeErrors().join()).toContain('500');
    expect((await run('network')).output).toContain('No requests.');
  });

  it.each([
    ['trace stop flow', /trace start/],
    ['eval "nope.nope"', /not valid JavaScript/],
    ['upload button "Warn" "package.json"', /opens no file dialog/],
  ])(
    'says what to do after "%s" fails',
    async (step, next) => {
      const { steps } = await run('goto /', step);
      expect(steps.at(-1)).toMatchObject({ ok: false, next: expect.stringMatching(next) });
    },
    20_000,
  );

  it('writes shots and traces', async () => {
    const { output } = await run('trace start', 'goto /', 'shot page', 'trace stop flow');
    expect(output).not.toContain('FAIL');
    expect(readFileSync(join(folder, 'page.aria.txt'), 'utf8')).toContain('heading "Camp"');
    expect(existsSync(join(folder, 'flow.zip'))).toBe(true);
  });
});
