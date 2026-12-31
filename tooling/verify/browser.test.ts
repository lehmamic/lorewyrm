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
  <a href="data:text/calendar,SUMMARY:Poll%0D%0A%20%20night%0D%0AEND:VEVENT" download="Night.ics">Calendar</a>
  <button onclick="fetch('/broken')">Break</button>
  <button onmouseenter="result.textContent = 'hovered'">Hover</button>
  <label><input type="checkbox" aria-disabled="true" aria-describedby="why" onclick="event.preventDefault(); result.textContent = 'refused'">Violet</label><span id="why">Reserved for the master.</span>
  <button onkeydown="this.held = true; setTimeout(() => { result.textContent = this.held ? 'held' : 'let go' })" onkeyup="this.held = false">Arrows</button>
  <ol>${['One', 'Two', 'Three'].map((name) => `<li ondragover="event.preventDefault()" ondrop="const box = this.getBoundingClientRect(); result.textContent = event.dataTransfer.getData('text') + (event.clientY > box.top + box.height / 2 ? ' after ' : ' before ') + '${name}'"><span draggable="true" ondragstart="event.dataTransfer.setData('text', '${name}')">::</span> <button>${name}</button></li>`).join('')}</ol>
  <img alt="" width="40" height="40" style="background: gray; touch-action: none" draggable="false" onpointerdown="this.setPointerCapture(event.pointerId); this.from = [event.clientX, event.clientY]" onpointerup="result.textContent = 'moved ' + (event.clientX - this.from[0]) + ' ' + (event.clientY - this.from[1])">
  <section aria-label="Gallery"><img alt="" src="/dot.svg"><img alt="" src="/missing.png"></section>
  <p>In the open</p><p hidden>In the open, and in a closed panel</p><p hidden>Out of sight</p>
  <p id="result" role="status"></p>`;

const printView = (
  content: string,
) => `<style>body { background: white } @media print { nav, button { display: none } }</style>
  <nav>App</nav><button>Print</button><div data-print-paper>${content}</div>`;
const paper = (content: string) => printView(`<section style="width: 300px; ${content}</section>`);

const areas = '<nav aria-label="Areas">Campaigns</nav>';

const dot = '<svg xmlns="http://www.w3.org/2000/svg" width="7" height="5"/>';

const layout = `<style>button { width: 20px; height: 20px; padding: 0 } .wide { width: 60px; height: 60px }
  .padded { position: relative } .padded::after { content: ''; position: absolute; inset: -16px }
  label { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px }
  .large { width: 48px; height: 48px }</style>
  <h1>Layout</h1><button>Top</button><p><button class="wide">Wide</button></p>
  <p style="padding: 20px"><button class="padded">Padded</button></p>
  <p style="padding: 20px"><label class="large"><button aria-label="Framed"></button></label> <label><button aria-label="Cramped"></button></label></p>
  <button onclick="this.style.height = '90px'">Grow</button>
  <section aria-label="Named"><button>Save</button></section>
  <section aria-label="Nameless"><button></button></section>
  <div style="height: 2000px"></div><button>Far down</button>`;

const cards = `<style>.card { border: 1px solid; width: 100px; height: 60px; margin: 4px; float: left }
  .low { padding-top: 20px } button { height: 20px } .corner { width: 100px; outline: none }
  .corner:focus { outline: 2px solid; outline-offset: 2px }</style><h1>Cards</h1>
  <div class="card"><span><button>Inside</button></span></div>
  <div class="card"><button style="margin-left: 80px; width: 60px">Sticks out</button></div>
  <div class="card low"><button>Lower</button></div>
  <div class="card"><button class="corner">Ring</button></div>
  <div class="card" style="width: 30px; overflow-wrap: anywhere; line-height: 0.8"><p>12</p><p>120000</p></div>
  <button aria-pressed="true">On</button><button aria-pressed="false">Off</button>`;

const fieldBox = (name: string, style: string, onTap = '') => `<div onmousedown="${onTap}"
  style="border: 1px solid; width: 200px; padding: 6px; ${style}"><input aria-label="${name}" style="border: 0"></div>`;
const focusesField = "if (event.target === this) { event.preventDefault(); this.querySelector('input').focus() }";
const fields = `<h1>Fields</h1>${fieldBox('Whole', 'height: 44px', focusesField)}${fieldBox('Dead edge', 'height: 44px')}
  ${fieldBox('Low', 'height: 20px', focusesField)}`;

const covered = `<style>.card { position: relative; width: 100px; height: 60px } .number { position: absolute; top: 20px }
  .name { position: absolute; z-index: 1; height: 30px }</style><h1>Covered</h1>
  ${['17', '18']
    .map(
      (value) => `<div class="card" onclick="result.textContent = event.target.closest('button') ? 'Name' : 'Card'">
    ${value === '17' ? '<button class="name">Watchfulness</button>' : ''}<span class="number">${value}</span></div>`,
    )
    .join('')}
  <p id="result" role="status"></p>`;

const pages: Record<string, string> = {
  '/covered': covered,
  '/fields': fields,
  '/cards': cards,
  '/layout': layout,
  '/locked': `${areas}<main><h1>Locked</h1><button disabled>Save</button><button>Cancel</button></main>`,
  '/clipped': `${areas}<main><h1>Clipped</h1><div style="height: 20px; overflow: hidden">
    <button style="height: 40px">Save</button></div><button>Cancel</button></main>`,
  '/fine': `${areas}<main><h1>Fine</h1></main>`,
  '/wide': `<style>@media (max-width: 400px) { .map { width: 500px } }</style>
    ${areas}<main><h1>Wide</h1><div class="map">Map</div></main>`,
  '/wide-shell': `${areas}<div style="width: 500px">Header</div><main><h1>Fine</h1>
    <span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap">For
    screen readers</span></main>`,
  '/scrolling': `<main><div class="scrolling" style="width: 100px; overflow-x: auto"><p style="width: 300px">Table</p></div></main>`,
  '/clipping': `<main><div class="clipping" style="width: 100px; overflow: hidden"><p style="width: 300px">Table</p></div></main>`,
  '/stretched': `<style>body { margin: 0 }</style><main style="width: 500px">Table</main>`,
  '/loud': `${areas}<main><h1>Loud</h1></main><script>console.error("the bell broke")</script>`,
  '/untitled': `${areas}<main><p>No heading</p></main>`,
  '/gone': `${areas}<main><h1>Not found</h1></main>`,
  '/sign-in': '<main><h1>Lorewyrm</h1><button>Sign in</button></main>',
  '/refused': `${areas}<main><h1>Administration</h1><p>Only administrators can open this area</p></main>`,
  '/hidden-areas': `<style>@media (max-width: 1000px) { nav { display: none } }</style>
    ${areas}<main><h1>Hidden areas</h1></main>`,
  '/sheet': paper('height: 100px">Bruna Wick'),
  '/cut-off': paper('height: 20px; overflow: hidden"><p>Strength</p><p>Dexterity</p><p>Wisdom</p>'),
  '/stray-button': paper('height: 100px"><a role="button" href="#">Back</a>'),
  '/bare': printView('<p>Bruna Wick</p>'),
  '/sheet-a4': `<style>@page { size: A4 }</style>${paper('height: 100px">Bruna Wick')}`,
  '/sheet-letter': `<style>@page { size: letter }</style>${paper('height: 100px">Bruna Wick')}`,
  '/sheet-a5': `<style>@page { size: A5 }</style>${paper('height: 100px">Bruna Wick')}`,
  '/sheet-mixed': `<style>@page a { size: A4 } @page b { size: letter }</style>${paper(
    'height: 100px"><div style="page: a">Bruna Wick</div><div style="page: b">Spells</div>',
  )}`,
  '/tiny': paper('font-size: 9pt">Bruna<p><small style="font-size: 5.5pt">Strength</small></p>'),
  '/tiny-on-paper': `<style>@media print { .rank { font-size: 5.5pt } }</style>${paper('"><p class="rank">Rank</p>')}`,
  '/smallest': paper(`font-size: 6pt">Bruna Wick<p style="display: none; font-size: 4pt">Hidden</p>
    <p style="visibility: hidden; font-size: 4pt">Unseen</p>`),
};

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
    if (request.url === '/dot.svg') {
      response.writeHead(200, { 'content-type': 'image/svg+xml' }).end(dot);
    } else if (request.url === '/missing.png') {
      response.writeHead(200, { 'content-type': 'image/png' }).end();
    } else if (request.url === '/slow') {
      setTimeout(() => response.end('{}'), 700);
    } else {
      const body = pages[request.url ?? ''] ?? html;
      response.writeHead(request.url === '/broken' ? 500 : 200, { 'content-type': 'text/html' }).end(body);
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
  return runOn(surface, ...lines);
}

async function runOn(on: Surface, ...lines: string[]) {
  const context = {
    surface: on,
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

  it('finds a text only where it can be seen', async () => {
    const { isOk } = await run('goto /', 'see text "In the open"', 'gone text "Out of sight"');
    expect(isOk).toBe(true);
  });

  it('tells a disabled element from one that can be used', async () => {
    const { steps } = await run('goto /locked', 'disabled button "Save"', 'disabled button "Cancel"');
    expect(steps.map((step) => step.ok)).toEqual([true, true, false]);
  }, 30_000);

  it('fails for an element that a frame cuts off', async () => {
    const { steps } = await run('goto /clipped', 'uncut button "Cancel"', 'uncut button "Save"');
    expect(steps.map((step) => step.ok)).toEqual([true, true, false]);
  }, 30_000);

  it('takes the first or the last of several equal elements', async () => {
    const { isOk, output } = await run('goto /', 'text first listitem "One"', 'text last listitem "Three"');
    expect(output).not.toContain('FAIL');
    expect(isOk).toBe(true);
  }, 20_000);

  it('fails when a name matches several elements, and keeps a picture', async () => {
    const { isOk, output, steps } = await run('goto /', 'click button "Open"', 'info');
    expect(steps.at(-1)?.next).toMatch(/Several elements match/);
    expect(isOk).toBe(false);
    expect(output).toContain('strict mode violation');
    expect(output).not.toContain('ok   info');
    expect(existsSync(join(folder, 'failure.png'))).toBe(true);
  });

  it.each([
    ['see h1 "Camp"', "getByRole('heading', { name: 'Camp'"],
    ['page /fine', 'closed'],
  ])('reports the failure of "%s" when the window is gone', async (step, error) => {
    await page.close();
    const { steps } = await run(step);
    expect(steps).toMatchObject([{ step, ok: false, error: expect.stringContaining(error) }]);
    expect(steps[0]?.error).not.toContain('picture:');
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

  it('drags from the middle of an element by some pixels, also past the window', async () => {
    const { output } = await run(
      'goto /',
      'drag first presentation by 30 -10',
      'text status "moved 30 -10"',
      'drag first presentation by -2000 0',
      'text status "moved -2000 0"',
    );
    expect(output).not.toContain('FAIL');
  });

  it('drags with a finger after "touch on"', async () => {
    const { output } = await run(
      'goto /',
      `eval "document.querySelector('img').addEventListener('pointerdown', (event) => { document.title = event.pointerType })"`,
      'touch on',
      'drag first presentation by 30 -10',
      'text status "moved 30 -10"',
      'eval "document.title"',
    );
    expect(output).not.toContain('FAIL');
    expect(output).toContain('"touch"');
  });

  it.each(['on', 'off'])('holds a drag until "drop", with touch %s', async (touch) => {
    const { output } = await run(
      'goto /',
      `touch ${touch}`,
      'hold first presentation by 30 -10',
      'gone status "moved 30 -10"',
      'drop',
      'text status "moved 30 -10"',
    );
    expect(output).not.toContain('FAIL');
  });

  it('finds a loaded picture by its size and name, and only a loaded one', async () => {
    const { output, steps } = await run(
      'goto /',
      'picture region "Gallery" "7x5 dot.svg"',
      'picture region "Gallery" /^7x5 /',
      'picture region "Gallery" "missing.png"',
    );
    expect(steps.map((step) => step.ok)).toEqual([true, true, true, false]);
    expect(output).toContain('7x5 dot.svg');
  }, 30_000);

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

  it('checks keyboard focus, state and description, and clicks what says it is disabled', async () => {
    const { output } = await run(
      'goto /',
      'focus checkbox "Violet"',
      'focused checkbox "Violet"',
      'description checkbox "Violet" "Reserved for the master."',
      'force-click checkbox "Violet"',
      'text status "refused"',
      'unchecked checkbox "Violet"',
    );
    expect(output).not.toContain('FAIL');
  });

  it('holds a key long enough for what happens a moment later', async () => {
    const { output } = await run('goto /', 'focus button "Arrows"', 'press "ArrowDown"', 'text status "held"');
    expect(output).not.toContain('FAIL');
  });

  it('fails a description that a screen reader does not get', async () => {
    const { isOk } = await run('goto /', 'description checkbox "Violet" "Another reason."');
    expect(isOk).toBe(false);
  }, 20_000);

  it('checks a computed style and fails on another value', async () => {
    const { isOk } = await run('goto /', 'style h1 "Camp" display "block"', 'style h1 "Camp" font-size /px$/');
    expect(isOk).toBe(true);

    const failed = await run('goto /', 'style h1 "Camp" display "flex"');
    expect(failed.isOk).toBe(false);
  }, 30_000);

  it('tells whether an element is in the window without scrolling', async () => {
    expect((await run('goto /layout', 'fits button "Top"')).isOk).toBe(true);
    expect((await run('goto /layout', 'fits button "Far down"')).isOk).toBe(false);
    expect((await run('goto /layout', 'scroll button "Far down"', 'fits button "Far down"')).isOk).toBe(false);
  }, 60_000);

  it('tells whether one element stands above another', async () => {
    expect((await run('goto /layout', 'above button "Top" button "Far down"')).isOk).toBe(true);
    expect((await run('goto /layout', 'above button "Far down" button "Top"')).isOk).toBe(false);
  }, 30_000);

  it('tells whether an element stays inside the box with a border around it', async () => {
    expect((await run('goto /cards', 'framed button "Inside"')).isOk).toBe(true);
    expect((await run('goto /cards', 'framed button "Sticks out"')).isOk).toBe(false);
    expect((await run('goto /cards', 'framed button "On"')).isOk).toBe(false);
  }, 30_000);

  it('counts the focus ring as a part of the element inside the box', async () => {
    expect((await run('goto /cards', 'framed button "Ring"')).isOk).toBe(true);
    expect((await run('goto /cards', 'focus button "Ring"', 'framed button "Ring"')).isOk).toBe(false);
  }, 30_000);

  it('tells whether two elements stand in one line', async () => {
    expect((await run('goto /cards', 'aligned button "Inside" button "Sticks out"')).isOk).toBe(true);
    expect((await run('goto /cards', 'aligned button "Inside" button "Lower"')).isOk).toBe(false);
  }, 30_000);

  it('tells whether an element starts directly right of another', async () => {
    expect((await run('goto /cards', 'beside button "On" button "Off" 12')).isOk).toBe(true);
    expect((await run('goto /cards', 'beside button "Off" button "On" 12')).isOk).toBe(false);
    expect((await run('goto /cards', 'beside button "Inside" button "Lower" 12')).isOk).toBe(false);
    expect((await run('goto /layout', 'beside button "Top" button "Far down" 12')).isOk).toBe(false);
  }, 40_000);

  it('tells whether two elements start at the same left edge', async () => {
    expect((await run('goto /layout', 'flush button "Top" button "Far down"')).isOk).toBe(true);
    expect((await run('goto /layout', 'flush button "Top" button "Padded"')).isOk).toBe(false);
  }, 30_000);

  it('tells whether a text stands in one line, also where the lines overlap', async () => {
    expect((await run('goto /cards', 'unbroken text ="12"')).isOk).toBe(true);
    expect((await run('goto /cards', 'unbroken text ="120000"')).isOk).toBe(false);
  }, 30_000);

  it('tells whether every element that matches is low enough and names those that are not', async () => {
    expect((await run('goto /layout', 'max-height in region "Named" button 20')).isOk).toBe(true);
    const { isOk, output } = await run('goto /layout', 'max-height button 20');
    expect(isOk).toBe(false);
    expect(output).toContain('60 px: Wide');
    expect((await run('goto /layout', 'max-height button "Nowhere" 20')).isOk).toBe(false);
  }, 40_000);

  it('tells whether an element is wide enough', async () => {
    expect((await run('goto /layout', 'min-width button "Wide" 60')).isOk).toBe(true);
    const { isOk, output } = await run('goto /layout', 'min-width button "Top" 60');
    expect(isOk).toBe(false);
    expect(output).toContain('narrower than 60 px');
  }, 30_000);

  it('tells a toggle button that is on from one that is off', async () => {
    expect((await run('goto /cards', 'pressed button "On"', 'unpressed button "Off"')).isOk).toBe(true);
    expect((await run('goto /cards', 'pressed button "Off"')).isOk).toBe(false);
    expect((await run('goto /cards', 'unpressed button "On"')).isOk).toBe(false);
  }, 30_000);

  it('proves that nothing jumped', async () => {
    const still = await run('goto /layout', 'place low button "Far down"', 'unmoved low button "Far down"');
    expect(still.isOk).toBe(true);

    const moved = await run(
      'goto /layout',
      'place low button "Far down"',
      'click button "Grow"',
      'unmoved low button "Far down"',
    );
    expect(moved.isOk).toBe(false);
  }, 30_000);

  it('tells whether a finger hits an element, also by its label or a hit area around it', async () => {
    expect((await run('goto /layout', 'tappable button "Framed"')).isOk).toBe(true);
    expect((await run('goto /layout', 'tappable button "Cramped"')).output).toContain('taps that miss it');
    expect((await run('goto /layout', 'tappable button "Wide"')).isOk).toBe(true);
    expect((await run('goto /layout', 'tappable button "Padded"')).isOk).toBe(true);
    expect((await run('goto /layout', 'tappable button "Top"')).isOk).toBe(false);
  }, 30_000);

  it('tells whether a tap at the edge of the box around a text field reaches the field', async () => {
    expect((await run('goto /fields', 'tappable-field textbox "Whole"')).isOk).toBe(true);
    expect((await run('goto /fields', 'tappable-field textbox "Dead edge"')).isOk).toBe(false);
    const low = await run('goto /fields', 'tappable-field textbox "Low"');
    expect(low.isOk).toBe(false);
    expect(low.output).toContain('height of the box around the field');
  }, 40_000);

  it('clicks the upper edge of an element, also where another one reaches over it', async () => {
    const covered = await run('goto /covered', 'click-top text ="17"', 'text status "Name"');
    expect(covered.output).not.toContain('FAIL');

    const free = await run('goto /covered', 'click-top text ="18"', 'text status "Card"');
    expect(free.output).not.toContain('FAIL');
  }, 30_000);

  it('turns the mouse into a finger and back', async () => {
    const { output } = await run(
      'goto /layout',
      'touch on',
      'eval "matchMedia(\'(pointer: coarse)\').matches"',
      'touch off',
      'eval "matchMedia(\'(pointer: coarse)\').matches"',
    );
    expect(output).toMatch(/true[\s\S]*false/);
  });

  it('names what axe finds', async () => {
    expect((await run('goto /layout', 'axe region "Named"')).isOk).toBe(true);

    const { isOk, output } = await run('goto /layout', 'axe region "Nameless"');
    expect(isOk).toBe(false);
    expect(output).toContain('button-name');
  }, 30_000);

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

  it('goes back and forward through the pages', async () => {
    const { isOk } = await run(
      'goto /fine',
      'goto /cards',
      'back',
      'see h1 "Fine"',
      'forward',
      'see h1 "Cards"',
      'gone h1 "Fine"',
    );
    expect(isOk).toBe(true);
  });

  it('reloads only after everything is stored that the page already shows', async () => {
    const { isOk } = await run('goto /', 'click button "Save"', 'see text "saved"', 'reload');
    expect(isOk).toBe(true);
    expect(saves).toBe(1);
  });

  it('checks name and content of a downloaded file with its long lines joined', async () => {
    const { isOk } = await run(
      'goto /',
      'download link "Calendar" "Night.ics"',
      'download link "Calendar" /\\nSUMMARY:Poll night\\n/',
    );
    expect(isOk).toBe(true);
    const wrong = await run('download link "Calendar" "METHOD:CANCEL"');
    expect(wrong.isOk).toBe(false);
    expect(wrong.output).toContain('The file has no METHOD:CANCEL');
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

  it('proves that nothing was asked since the last look at the network', async () => {
    await run('goto /', 'settle', 'network');
    expect((await run('click button "Warn"', 'network none')).isOk).toBe(true);
    const { isOk, output } = await run('click button "Later"', 'network none');
    expect(isOk).toBe(false);
    expect(output).toMatch(/expected no request[\s\S]*GET \/slow/);
  });

  it('proves that nothing in an element scrolls sideways or is cut off, whatever is around it', async () => {
    expect((await run('size 390 800', 'goto /wide-shell', 'unscrolled main')).output).not.toContain('FAIL');
    const { isOk, output } = await run('goto /wide', 'unscrolled main');
    expect(isOk).toBe(false);
    expect(output).toMatch(/scrolls sideways[\s\S]*\d+ px, <main>/);
  }, 20_000);

  it.each(['scrolling', 'clipping', 'stretched'])('names what is hidden sideways by a %s frame', async (kind) => {
    const { isOk, output } = await run('size 390 800', `goto /${kind}`, 'unscrolled main');
    expect(isOk).toBe(false);
    expect(output).toContain(
      kind === 'stretched' ? '110 px outside of the window, <main' : `200 px, <div class="${kind}"`,
    );
  });

  it('takes an expected error off, so that it does not fail the drive', async () => {
    const { output } = await run('goto /loud', 'expect-error "the bell broke"');
    expect(output).not.toContain('FAIL');
    expect(recorder.takeErrors()).toEqual([]);
  });

  it('keeps every other error and fails when the expected one never came', async () => {
    const { steps } = await run('goto /loud', 'expect-error "the roof fell"');
    expect(steps.at(-1)).toMatchObject({ ok: false, error: expect.stringContaining('no error of the page') });
    expect(recorder.takeErrors().join()).toContain('the bell broke');
  }, 20_000);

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

  it('passes a page with a heading that fits every width, and leaves the window as it was', async () => {
    const { isOk, output } = await run('page /fine', 'eval "innerWidth"');
    expect(output).not.toContain('FAIL');
    expect(output).toContain('\n1280\n');
    expect(isOk).toBe(true);
  }, 20_000);

  it('names every broken page with its problem, goes on to the next and keeps a picture of each', async () => {
    const { isOk, steps } = await run('page /wide', 'page /loud', 'page /gone', 'page /fine', 'eval "innerWidth"');
    expect(steps.map(({ ok }) => ok)).toEqual([false, false, false, true, true]);
    expect(isOk).toBe(false);
    expect(steps[0]?.error).toMatch(/^\/wide\n- scrolls sideways at 375 px: \d+ px, <div class="map">/);
    expect(steps[0]?.error).not.toContain('640 px');
    expect(steps[1]?.error).toMatch(/^\/loud\n- Console error: the bell broke/);
    expect(steps[2]?.error).toMatch(/^\/gone\n- shows "Not found"/);
    expect(steps[4]?.text).toBe('1280');
    for (const number of [1, 2, 3]) {
      expect(steps[number - 1]?.error).toContain(`failure-${number}.png`);
      expect(existsSync(join(folder, `failure-${number}.png`))).toBe(true);
    }
  }, 30_000);

  it('fails a page without a heading', async () => {
    const { steps } = await run('page /untitled');
    expect(steps[0]).toMatchObject({ ok: false, error: expect.stringContaining('- no visible h1') });
  }, 30_000);

  it.each([
    ['/sign-in', '- no navigation "Areas"'],
    ['/refused', '- shows "Only administrators can open this area"'],
  ])(
    'fails the page %s that is not the one asked for',
    async (path, problem) => {
      const { steps } = await run(`page ${path}`);
      expect(steps[0]).toMatchObject({ ok: false, error: expect.stringContaining(problem) });
    },
    30_000,
  );

  it('looks for the navigation only at the size the window has', async () => {
    const { isOk, output } = await run('page /hidden-areas');
    expect(output).not.toContain('FAIL');
    expect(isOk).toBe(true);
  }, 20_000);

  it('reports an error that was there before the page', async () => {
    const { steps } = await run('goto /', 'click button "Break"', 'settle', 'page /fine');
    expect(steps.at(-1)?.error).toMatch(/- already there before this page: Console error: .*500/);
  }, 20_000);

  it('counts the pages of a print view and shows the screen again afterwards', async () => {
    const { output } = await run('goto /sheet', 'paper', 'paper 1', 'see button "Print"');
    expect(output).not.toContain('FAIL');
  }, 20_000);

  it.each([
    ['/sheet', 'paper 2', /Pages in the PDF: 1, not 2/],
    ['/sheet-a4', 'paper 1 Letter', /Not Letter: page 1 is 209\.9 x 297\.0 mm/],
    ['/sheet-letter', 'paper 1 A4', /Not A4: page 1 is 215\.9 x 279\.4 mm/],
    ['/sheet-a5', 'paper 1', /Not A4 or Letter: page 1 is 14\d\.\d x 2\d\d\.\d mm/],
    ['/sheet-mixed', 'paper 2', /Not A4: page 2 is 215\.9 x 279\.4 mm/],
    ['/tiny', 'paper', /Smaller than 6 pt on the paper:\n- "Strength" 5\.5 pt/],
    ['/tiny-on-paper', 'paper', /"Rank" 5\.5 pt/],
    ['/cut-off', 'paper', /Cut off on the paper:[\s\S]*Wisdom/],
    ['/stray-button', 'paper', /nothing to click is printed/],
    ['/bare', 'paper', /Nothing was checked/],
  ])(
    'refuses the print view %s with "%s"',
    async (path, step, error) => {
      const { steps } = await run(`goto ${path}`, step);
      expect(steps.at(-1)).toMatchObject({ ok: false, error: expect.stringMatching(error) });
    },
    20_000,
  );

  it.each([
    ['/sheet-a4', 'paper 1 A4'],
    ['/sheet-a4', 'paper 1'],
    ['/sheet-letter', 'paper 1 Letter'],
    ['/sheet-letter', 'paper 1'],
    ['/smallest', 'paper'],
  ])(
    'accepts the print view %s with "%s"',
    async (path, step) => {
      const { isOk, output } = await run(`goto ${path}`, step);
      expect(output).not.toContain('FAIL');
      expect(isOk).toBe(true);
    },
    20_000,
  );

  it('fails for text under 6 pt where there is no PDF', async () => {
    const studio: Surface = { ...surface, name: 'studio', printPages: undefined };
    const { steps } = await runOn(studio, 'goto /tiny', 'paper 1');
    expect(steps.at(-1)).toMatchObject({ ok: false, error: expect.stringContaining('"Strength" 5.5 pt') });
  }, 20_000);

  it('says that it did not count the pages where there is no PDF', async () => {
    const studio: Surface = { ...surface, name: 'studio', printPages: undefined };
    const { isOk, output } = await runOn(studio, 'goto /sheet', 'paper 2');
    expect(output).toContain('pages not counted: there is no PDF with --on studio');
    expect(isOk).toBe(true);
  }, 20_000);

  it('cuts the connection and gives it back', async () => {
    const reach = `eval "fetch('/fast').then(() => 'reached', () => 'cut')"`;
    const { steps } = await run('goto /', 'offline', 'eval "navigator.onLine"', reach, 'online', reach);
    expect(steps.map(({ text }) => text)).toEqual([undefined, undefined, 'false', '"cut"', undefined, '"reached"']);
  });
});
