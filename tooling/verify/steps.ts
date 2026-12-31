import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

import { type CDPSession, expect, type Locator, type Page } from '@playwright/test';
import type { AxeResults } from 'axe-core';

import {
  type ApiContext,
  type ApiRun,
  checkAnswer,
  describeTools,
  insertKept,
  keepValue,
  parseCall,
  parseRefused,
  type PathPart,
  readAgentPrompt,
} from './api-steps.ts';
import { CliError, didYouMean, script as cliScript } from './cli.ts';
import { repository } from './instance.ts';
import { people } from './issuer.ts';
import { findLink, readMail, readMailFiles, searchMails, unfold } from './mail.ts';
import { type Recorder, renderRequest } from './recorder.ts';
import type { StepResult } from './report.ts';
import type { PageSize, Surface, SurfaceName } from './surface.ts';

// Without a surface no step may need a page.
export type StepContext = ApiContext & { surface?: Surface; mailUrl: string };
type PageContext = StepContext & { surface: Surface; page: Page; recorder: Recorder };
type Role = Parameters<Page['getByRole']>[0];
type Name = { name?: string | RegExp; exact?: boolean };
type Target = (page: Page) => Locator;
type StepOutput = { text: string; data?: unknown };
type Run = (context: PageContext) => Promise<StepOutput | void>;
type Verb = { group: string; usage: string; summary: string; goesOn?: true } & (
  | { only?: SurfaceName; parse: (tokens: string[]) => Run }
  // Needs no page. Gets the rest of the line as it is, because GraphQL and JSON have quotes of their own.
  | { only?: SurfaceName; parseApi: (rest: string) => ApiRun }
);
export type Step = { line: string; needsPage: boolean; goesOn?: true; run: Run };

const timeout = Number(process.env.VERIFY_STEP_TIMEOUT ?? 10_000);

export function tokenize(line: string): string[] {
  const tokens = line.match(/=?"(?:[^"\\]|\\.)*"|\/(?:[^/\\]|\\.)+\/(?=\s|$)|\S+/g) ?? [];
  return tokens;
}

const unquote = (token: string) => (token.startsWith('"') ? (JSON.parse(token) as string) : token);

function parseName(token: string | undefined): Name {
  if (token === undefined) {
    return {};
  }
  if (token.startsWith('="')) {
    return { name: unquote(token.slice(1)), exact: true };
  }
  return token.length > 2 && token.startsWith('/') && token.endsWith('/')
    ? { name: new RegExp(token.slice(1, -1)) }
    : { name: unquote(token) };
}

const isName = (token: string | undefined) => token !== undefined && /^(=?"|\/)/.test(token);

// The last "values" tokens belong to the step, so that an element without a name can be followed by a value.
function takeTarget(tokens: string[], values = 0): Target {
  let scope: (page: Page) => Page | Locator = (page) => page;
  for (;;) {
    const parent = scope;
    const isScope = tokens[0] === 'in' && tokens.shift() !== undefined;
    const position = tokens[0] === 'first' || tokens[0] === 'last' ? (tokens.shift() as 'first' | 'last') : undefined;
    const role = tokens.shift();
    if (!role || isName(role)) {
      throw new Error('The step names no element with a role, such as button "Save".');
    }
    const { name, exact } = parseName(isName(tokens[0]) && tokens.length > values ? tokens.shift() : undefined);
    const level = /^h([1-6])$/.exec(role)?.[1];
    if (role === 'text' && name === undefined) {
      throw new Error('The element "text" needs the text to look for.');
    }
    const find: Target = (page) => {
      const found =
        role === 'text'
          ? parent(page).getByText(name!, { exact }).filter({ visible: true })
          : level
            ? parent(page).getByRole('heading', { name, exact, level: Number(level) })
            : parent(page).getByRole(role as Role, { name, exact });
      return position ? found[position]() : found;
    };
    if (!isScope) {
      return find;
    }
    scope = find;
  }
}

function takeValue(tokens: string[]): string {
  const token = tokens.shift();
  if (token === undefined) {
    throw new Error('The step is missing its last value.');
  }
  return unquote(token);
}

function takeExpected(tokens: string[]): string | RegExp {
  const token = tokens.shift();
  if (token === undefined) {
    throw new Error('The step is missing what to expect.');
  }
  return parseName(token).name!;
}

function takeFileName(tokens: string[]): string {
  const name = takeValue(tokens);
  if (!/^[\w-]+$/.test(name)) {
    throw new Error('A file is named with letters, digits, "-" and "_" only.');
  }
  return name;
}

function takeOnly<Value>(rest: string, take: (tokens: string[]) => Value): Value {
  const tokens = tokenize(rest);
  const value = take(tokens);
  if (tokens.length > 0) {
    throw new Error(`Not understood at the end of the step: ${tokens.join(' ')}.`);
  }
  return value;
}

async function capture({ page, folder }: PageContext, name: string): Promise<StepOutput> {
  mkdirSync(folder, { recursive: true });
  const path = join(folder, name);
  await page.screenshot({ path: `${path}.png`, animations: 'disabled' });
  writeFileSync(`${path}.aria.txt`, `${page.url()}\n\n${await page.locator('body').ariaSnapshot()}\n`);
  const files = [`${path}.png`, `${path}.aria.txt`];
  return { text: `     ${path}.png and .aria.txt`, data: { files } };
}

async function waitUntilLoaded(page: Page) {
  await expect(page.getByRole('status', { name: /^Loading/ })).toHaveCount(0, { timeout });
}

async function signIn({ page, surface }: PageContext) {
  await surface.open('/');
  const button = page.getByRole('button', { name: 'Sign in' });
  const navigation = page.getByRole('navigation', { name: 'Areas' });
  await expect(button.or(navigation)).toBeVisible({ timeout });
  if (await button.isVisible()) {
    await surface.prepareSignIn();
    await button.click();
    await surface.chooseIdentity();
  }
  await expect(navigation).toBeVisible({ timeout });
}

async function findMail({ person, mailUrl }: StepContext, subject: string): Promise<string> {
  const { email } = people[person];
  let id: string | undefined;
  await expect
    .poll(async () => ([id] = await searchMails(mailUrl, email, subject)).length, {
      timeout: 20_000,
      message: `no mail to ${email} with "${subject}" in the subject`,
    })
    .toBeGreaterThan(0);
  return id!;
}

async function openMail(context: PageContext, subject: string, label?: string): Promise<StepOutput> {
  const { page, mailUrl } = context;
  const text = await readMail(mailUrl, await findMail(context, subject));
  const link = findLink(text, label);
  await page.goto(link);
  return { text, data: { mail: text, link } };
}

function checkFile(text: string, expected: string | RegExp): StepOutput {
  if (!(typeof expected === 'string' ? text.includes(expected) : expected.test(text))) {
    throw new Error(`The file has no ${String(expected)}:\n${text}`);
  }
  return { text, data: { file: text } };
}

async function checkMailFile(context: PageContext, subject: string, expected: string | RegExp): Promise<StepOutput> {
  return checkFile(await readMailFiles(context.mailUrl, await findMail(context, subject)), expected);
}

async function checkDownload({ page }: PageContext, target: Target, expected: string | RegExp): Promise<StepOutput> {
  const [download] = await Promise.all([page.waitForEvent('download', { timeout }), target(page).click({ timeout })]);
  const content = unfold(readFileSync(await download.path(), 'utf8'));
  return checkFile(`${download.suggestedFilename()}\n${content}`, expected);
}

async function expectNoMail({ person, mailUrl }: StepContext, subject: string) {
  const { email } = people[person];
  if ((await searchMails(mailUrl, email, subject)).length > 0) {
    throw new Error(`There is a mail to ${email} with "${subject}" in the subject.`);
  }
}

async function settle({ page, recorder }: PageContext) {
  await waitUntilLoaded(page);
  await recorder.waitUntilQuiet(timeout);
  await waitUntilLoaded(page);
}

function measureSidewaysScroll(page: Page): Promise<string> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const main = document.querySelector('main');
    const right = main?.getBoundingClientRect().right ?? root.clientWidth;
    const hidden = Math.max(root.scrollWidth - root.clientWidth, main ? main.scrollWidth - main.clientWidth : 0);
    const culprit = [...(main ?? document.body).querySelectorAll('*')].find(
      (element) => element.getBoundingClientRect().right > right + 1,
    );
    return hidden > 0 ? `${hidden} px, ${culprit?.outerHTML.slice(0, 160) ?? 'outside of main'}` : '';
  });
}

async function waitForNoScroll(page: Page, measure: () => Promise<string>): Promise<string> {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await waitUntilLoaded(page);
  const deadline = Date.now() + 2_000;
  let found = await measure();
  while (found && Date.now() < deadline) {
    await page.waitForTimeout(50);
    found = await measure();
  }
  return found;
}

const findSidewaysScroll = (page: Page) => waitForNoScroll(page, () => measureSidewaysScroll(page));

function findHiddenSideways(element: Element): string {
  const describe = (node: Element) => {
    const tag = (node.cloneNode() as Element).outerHTML.replace(/<\/.*$/, '').slice(0, 160);
    return `${tag} ${node.textContent?.trim().replace(/\s+/g, ' ').slice(0, 60)}`;
  };
  const isOnlyForScreenReaders = (node: Element) => {
    const { clip, clipPath } = getComputedStyle(node);
    return clipPath === 'inset(50%)' || clip === 'rect(0px, 0px, 0px, 0px)';
  };
  const outside = Math.round(element.getBoundingClientRect().right - document.documentElement.clientWidth);
  const problems = outside > 0 ? [`${outside} px outside of the window, ${describe(element)}`] : [];
  for (const node of [element, ...element.querySelectorAll('*')]) {
    const hidden = node.scrollWidth - node.clientWidth;
    const isFrame = node === element || getComputedStyle(node).overflowX !== 'visible';
    if (hidden > 0 && node.clientWidth > 0 && isFrame && !isOnlyForScreenReaders(node)) {
      problems.push(`${hidden} px, ${describe(node)}`);
    }
  }
  return problems.join('\n');
}

function parseUnscrolled(tokens: string[]): Run {
  const target = takeTarget(tokens);
  return async ({ page }) => {
    await expect(target(page)).toBeVisible({ timeout });
    const found = await waitForNoScroll(page, () => target(page).evaluate(findHiddenSideways));
    if (found) {
      throw new Error(`It scrolls sideways or cuts something off:\n${found}`);
    }
  };
}

const administratorsOnly = 'Only administrators can open this area';

async function checkPage(context: PageContext, path: string) {
  const { page, surface, recorder } = context;
  const problems = recorder.takeErrors().map((error) => `already there before this page: ${error}`);
  const attempt = async (check: () => Promise<void>) => {
    try {
      await check();
    } catch (error) {
      problems.push(stripVTControlCharacters((error as Error).message));
    }
  };
  const { width, height } = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  try {
    await attempt(() => surface.open(path));
    await attempt(() => settle(context));
    const heading = page.getByRole('heading', { level: 1 }).first();
    await attempt(() =>
      heading.waitFor({ timeout }).catch(() => {
        throw new Error('no visible h1');
      }),
    );
    await attempt(async () => {
      if ((await page.getByRole('heading', { name: 'Not found' }).count()) > 0) {
        problems.push('shows "Not found"');
      }
    });
    await attempt(() =>
      page
        .getByRole('navigation', { name: 'Areas' })
        .waitFor({ timeout })
        .catch(() => {
          throw new Error('no navigation "Areas": not signed in, or a page without the app around it');
        }),
    );
    await attempt(async () => {
      if (await page.getByText(administratorsOnly).isVisible()) {
        problems.push(`shows "${administratorsOnly}"`);
      }
    });
    for (const layoutWidth of surface.layoutWidths) {
      await attempt(async () => {
        await surface.resize(layoutWidth, height);
        const scroll = await findSidewaysScroll(page);
        if (scroll) {
          problems.push(`scrolls sideways at ${layoutWidth} px: ${scroll}`);
        }
      });
    }
  } finally {
    await surface.resize(width, height);
  }
  await attempt(() => recorder.waitUntilQuiet(timeout));
  problems.push(...recorder.takeErrors());
  if (problems.length > 0) {
    throw new CliError(
      `${path}\n${problems.map((problem) => `- ${problem}`).join('\n')}`,
      'Look at the picture, at another width with "size <width> <height>" and "shot <name>".',
    );
  }
}

function findCutOffContent(page: Page): Promise<{ containers: number; cutOff: string[] }> {
  return page.evaluate(() => {
    const tolerance = 1.5;
    const containers = [
      ...document.querySelectorAll<HTMLElement>('[data-print-paper] section, [data-print-paper] article'),
    ].filter((container) => container.querySelector('section') === null);
    const cutOff = containers.flatMap((container) => {
      const area = container.getBoundingClientRect();
      return [...container.querySelectorAll<HTMLElement>('*')]
        .filter((element) => !element.closest('svg') && element.textContent?.trim() && element.offsetParent)
        .filter((element) => {
          const { bottom, right } = element.getBoundingClientRect();
          const { overflowY } = getComputedStyle(element);
          const isClipped =
            overflowY === 'hidden' &&
            element.scrollHeight > element.clientHeight + tolerance + 1 &&
            element.clientHeight > 0;
          return bottom > area.bottom + tolerance || right > area.right + tolerance || isClipped;
        })
        .map((element) => `${container.innerText.slice(0, 24)}: ${element.innerText.slice(0, 40)}`);
    });
    return { containers: containers.length, cutOff };
  });
}

function findSmallText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const smallest = 6;
    const tolerance = 0.01;
    return [...document.querySelectorAll('[data-print-paper], [data-print-paper] *')].flatMap((element) => {
      const range = document.createRange();
      const text = [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())
        .filter((node) => {
          range.selectNodeContents(node);
          return range.getClientRects().length > 0;
        })
        .map((node) => node.textContent!.trim())
        .join(' ');
      const { fontSize, visibility } = getComputedStyle(element);
      const points = parseFloat(fontSize) * 0.75;
      const isSmall = text !== '' && visibility === 'visible' && points < smallest - tolerance;
      return isSmall ? [`"${text.slice(0, 40)}" ${Number(points.toFixed(2))} pt`] : [];
    });
  });
}

const paperSizes = { A4: { width: 210, height: 297 }, Letter: { width: 215.9, height: 279.4 } } as const;

type Paper = keyof typeof paperSizes;

function isPaper(value: string): value is Paper {
  return Object.hasOwn(paperSizes, value);
}

function paperOf({ width, height }: PageSize): Paper | undefined {
  const tolerance = 1;
  return Object.keys(paperSizes)
    .filter(isPaper)
    .find(
      (paper) =>
        Math.abs(paperSizes[paper].width - width) <= tolerance &&
        Math.abs(paperSizes[paper].height - height) <= tolerance,
    );
}

function checkPageSizes(sizes: PageSize[], paper: Paper | undefined) {
  const expected = paper ?? (sizes[0] && paperOf(sizes[0]));
  const wrong = sizes.flatMap((size, index) =>
    expected && paperOf(size) === expected
      ? []
      : [`page ${index + 1} is ${size.width.toFixed(1)} x ${size.height.toFixed(1)} mm`],
  );
  if (wrong.length > 0) {
    throw new CliError(
      `Not ${expected ?? 'A4 or Letter'}: ${wrong.join(', ')}.`,
      'Set the paper of the print view with "@page { size }", the same on every page.',
    );
  }
}

type PaperCheck = { pages: number; paper: Paper | undefined };

async function checkPaper(context: PageContext, expected: PaperCheck | undefined): Promise<StepOutput | void> {
  const { page, surface } = context;
  await settle(context);
  await expect(page.locator('[data-print-paper]').first()).toBeVisible({ timeout });
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeEnabled({ timeout });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.emulateMedia({ media: 'print' });
  try {
    await expect(page.getByRole('navigation').or(page.getByRole('button')), 'nothing to click is printed').toHaveCount(
      0,
      {
        timeout,
      },
    );
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(background, 'the paper is white').toBe('rgb(255, 255, 255)');
    const { containers, cutOff } = await findCutOffContent(page);
    if (containers === 0) {
      throw new Error('Nothing was checked: the paper has no section or article that could cut content off.');
    }
    if (cutOff.length > 0) {
      throw new Error(`Cut off on the paper:\n${cutOff.map((entry) => `- ${entry}`).join('\n')}`);
    }
    const small = await findSmallText(page);
    if (small.length > 0) {
      throw new CliError(
        `Smaller than 6 pt on the paper:\n${small.map((entry) => `- ${entry}`).join('\n')}`,
        'Give these texts at least 6 pt in print media.',
      );
    }
  } finally {
    await page.emulateMedia({ media: null });
  }
  if (expected === undefined) {
    return;
  }
  if (!surface.printPages) {
    return { text: `     pages not counted: there is no PDF with --on ${surface.name}` };
  }
  const sizes = await surface.printPages();
  if (sizes.length !== expected.pages) {
    throw new CliError(
      `Pages in the PDF: ${sizes.length}, not ${expected.pages}.`,
      'Look for what spills onto another page, or change the number when the layout changed on purpose.',
    );
  }
  checkPageSizes(sizes, expected.paper);
}

function parsePaper(tokens: string[]): Run {
  if (tokens.length === 0) {
    return (context) => checkPaper(context, undefined);
  }
  const pages = Number(takeValue(tokens));
  if (!(Number.isInteger(pages) && pages > 0)) {
    throw new Error('The number of pages is a whole number above 0.');
  }
  const paper = tokens.length > 0 ? takeValue(tokens) : undefined;
  if (paper !== undefined && !isPaper(paper)) {
    throw new Error(`The paper is ${Object.keys(paperSizes).join(' or ')}, not "${paper}".`);
  }
  return (context) => checkPaper(context, { pages, paper });
}

async function describePage({ page, person }: PageContext): Promise<StepOutput> {
  const h1 = await page.getByRole('heading', { level: 1 }).allInnerTexts();
  const openDialogs = await page.getByRole('dialog').count();
  const size = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  const data = { person, name: people[person].name, url: page.url(), title: await page.title(), h1, openDialogs, size };
  return {
    text: `${data.name} (${person}) at ${data.url}
title "${data.title}", h1 ${JSON.stringify(h1)}, ${openDialogs} open dialogs, ${size.width} x ${size.height}`,
    data,
  };
}

function onTarget(act: (target: Locator) => Promise<unknown>) {
  return (tokens: string[]): Run => {
    const target = takeTarget(tokens);
    return async ({ page }) => {
      await act(target(page));
    };
  };
}

async function clickTop(target: Locator) {
  await target.scrollIntoViewIfNeeded({ timeout });
  const box = await target.boundingBox({ timeout });
  if (!box) {
    throw new Error('The element is not visible.');
  }
  await target.click({ timeout, force: true, position: { x: box.width / 2, y: 1 } });
}

const nearestSortable = 'xpath=ancestor-or-self::*[@draggable="true" or .//*[@draggable="true"]][1]';

async function dragOnto(source: Locator, target: Locator) {
  const row = source.locator(nearestSortable);
  const handle = row.locator('xpath=descendant-or-self::*[@draggable="true"][1]');
  const targetRow = target.locator(nearestSortable);
  await handle.scrollIntoViewIfNeeded({ timeout });
  const [from, to] = [await row.boundingBox({ timeout }), await targetRow.boundingBox({ timeout })];
  if (!from || !to) {
    throw new Error('One of the two elements is not visible.');
  }
  const y = from.y < to.y ? to.height - 2 : 2;
  await handle.dragTo(targetRow, { targetPosition: { x: to.width / 2, y }, timeout });
}

const smallestTarget = 44;

function parseFits(tokens: string[]): Run {
  const target = takeTarget(tokens);
  return async ({ page }) => {
    await expect(target(page)).toBeInViewport({ ratio: 1, timeout });
    expect(await page.evaluate(() => scrollY), 'the window is not scrolled').toBe(0);
  };
}

function parseAbove(tokens: string[]): Run {
  const first = takeTarget(tokens);
  const second = takeTarget(tokens);
  return async ({ page }) => {
    await expect
      .poll(
        async () => {
          const [upper, lower] = [await first(page).boundingBox(), await second(page).boundingBox()];
          return upper && lower ? upper.y + upper.height - lower.y : undefined;
        },
        { timeout, message: 'how many pixels the first element reaches below the top of the second' },
      )
      .toBeLessThanOrEqual(1);
  };
}

function parseAligned(tokens: string[]): Run {
  const first = takeTarget(tokens);
  const second = takeTarget(tokens);
  return async ({ page }) => {
    await expect
      .poll(
        async () => {
          const [one, other] = [await first(page).boundingBox(), await second(page).boundingBox()];
          return one && other ? Math.abs(one.y + one.height / 2 - (other.y + other.height / 2)) : undefined;
        },
        { timeout, message: 'how many pixels the middles of the two are apart in height' },
      )
      .toBeLessThanOrEqual(1);
  };
}

function parseBeside(tokens: string[]): Run {
  const first = takeTarget(tokens);
  const second = takeTarget(tokens);
  const most = takePixels(tokens);
  return async ({ page }) => {
    await expect(async () => {
      const [one, other] = [await first(page).boundingBox(), await second(page).boundingBox()];
      expect(one, 'the first element is not on the page').not.toBeNull();
      expect(other, 'the second element is not on the page').not.toBeNull();
      const distance = other!.x - (one!.x + one!.width);
      expect(distance, 'how many pixels the second starts right of the first').toBeGreaterThanOrEqual(-1);
      expect(distance, 'how many pixels the second starts right of the first').toBeLessThanOrEqual(most);
      expect(other!.y, 'the second starts below the first').toBeLessThan(one!.y + one!.height);
      expect(one!.y, 'the second ends above the first').toBeLessThan(other!.y + other!.height);
    }).toPass({ timeout });
  };
}

function parseFlush(tokens: string[]): Run {
  const first = takeTarget(tokens);
  const second = takeTarget(tokens);
  return async ({ page }) => {
    await expect
      .poll(
        async () => {
          const [one, other] = [await first(page).boundingBox(), await second(page).boundingBox()];
          return one && other ? Math.abs(one.x - other.x) : undefined;
        },
        { timeout, message: 'how many pixels the left edges of the two are apart' },
      )
      .toBeLessThanOrEqual(1);
  };
}

function countLines(element: Element): number {
  const range = document.createRange();
  range.selectNodeContents(element);
  const boxes = [...range.getClientRects()].filter(({ width }) => width > 0).sort((one, other) => one.top - other.top);
  let lines = 0;
  let middle = -Infinity;
  for (const box of boxes) {
    if (box.top > middle) {
      lines += 1;
      middle = box.top + box.height / 2;
    }
  }
  return lines;
}

function parseUnbroken(tokens: string[]): Run {
  const target = takeTarget(tokens);
  return async ({ page }) => {
    await expect(target(page)).toBeVisible({ timeout });
    await expect
      .poll(() => target(page).evaluate(countLines), { timeout, message: 'how many lines its text takes' })
      .toBe(1);
  };
}

function takePixels(tokens: string[]): number {
  const pixels = Number(takeValue(tokens));
  if (!(pixels > 0)) {
    throw new Error('The size is a number of pixels above 0.');
  }
  return pixels;
}

async function checkMaxHeight(targets: Locator, limit: number) {
  await expect(targets.first()).toBeVisible({ timeout });
  await expect
    .poll(
      () =>
        targets.evaluateAll(
          (elements, most) =>
            elements
              .map((element) => ({ height: element.getBoundingClientRect().height, text: element.textContent }))
              .filter(({ height }) => height > most + 0.5)
              .map(({ height, text }) => `${Math.round(height)} px: ${text.trim()}`),
          limit,
        ),
      { timeout, message: `higher than ${limit} px` },
    )
    .toEqual([]);
}

async function checkMinWidth(target: Locator, limit: number) {
  await expect(target).toBeVisible({ timeout });
  await expect
    .poll(() => target.evaluate((element) => Math.round(element.getBoundingClientRect().width)), {
      timeout,
      message: `narrower than ${limit} px`,
    })
    .toBeGreaterThanOrEqual(limit);
}

function findOutsideFrame(element: Element): string {
  const drawsFrame = (node: Element) => {
    const { borderTopStyle, borderTopWidth, borderTopColor } = getComputedStyle(node);
    return borderTopStyle !== 'none' && parseFloat(borderTopWidth) > 0 && borderTopColor !== 'rgba(0, 0, 0, 0)';
  };
  let frame = element.parentElement;
  while (frame && !drawsFrame(frame)) {
    frame = frame.parentElement;
  }
  if (!frame) {
    return 'no box with a border around it';
  }
  const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(element);
  const ring = outlineStyle === 'none' ? 0 : Math.max(0, parseFloat(outlineWidth) + parseFloat(outlineOffset));
  const [inner, outer] = [element.getBoundingClientRect(), frame.getBoundingClientRect()];
  const reach =
    ring +
    Math.max(outer.left - inner.left, inner.right - outer.right, outer.top - inner.top, inner.bottom - outer.bottom);
  return reach > 1 ? `${Math.round(reach)} px outside of its box` : '';
}

function parseFramed(tokens: string[]): Run {
  const target = takeTarget(tokens);
  return async ({ page }) => {
    await expect(target(page)).toBeVisible({ timeout });
    await expect.poll(() => target(page).evaluate(findOutsideFrame), { timeout }).toBe('');
  };
}

async function findPlace(target: Locator): Promise<string> {
  const box = await target.boundingBox({ timeout });
  if (!box) {
    throw new Error('The element is not visible.');
  }
  return `${Math.round(box.x)}, ${Math.round(box.y)}`;
}

function parsePlace(tokens: string[]): Run {
  const name = takeFileName(tokens);
  const target = takeTarget(tokens);
  return async ({ page, memory }) => {
    const place = await findPlace(target(page));
    memory.kept.set(`place-${name}`, place);
    return { text: `     ${name} is at ${place}` };
  };
}

function parseUnmoved(tokens: string[]): Run {
  const name = takeFileName(tokens);
  const target = takeTarget(tokens);
  return async ({ page, memory }) => {
    const place = memory.kept.get(`place-${name}`);
    if (!place) {
      throw new Error(`No place is kept as "${name}". Keep it with "place ${name} <element>".`);
    }
    await expect.poll(() => findPlace(target(page)), { timeout }).toBe(place);
  };
}

function findMissedTaps(element: Element, size: number): string[] {
  element.scrollIntoView({ block: 'center', inline: 'center' });
  const { x, y, width, height } = element.getBoundingClientRect();
  const reach = size / 2 - 1;
  const targets = [element, ...((element as HTMLButtonElement).labels ?? [])];
  return [
    [-reach, 0],
    [reach, 0],
    [0, -reach],
    [0, reach],
  ].flatMap(([right, down]) => {
    const hit = document.elementFromPoint(x + width / 2 + right!, y + height / 2 + down!);
    return targets.some((target) => target.contains(hit))
      ? []
      : [`${right} px right and ${down} px down of the middle`];
  });
}

function parseTappable(tokens: string[]): Run {
  const target = takeTarget(tokens);
  return async ({ page }) => {
    await expect
      .poll(() => target(page).evaluate(findMissedTaps, smallestTarget), {
        timeout,
        message: `taps that miss it within ${smallestTarget} x ${smallestTarget} px`,
      })
      .toEqual([]);
  };
}

type FieldBox = { height: number; taps: { x: number; y: number }[] };

function findFieldBox(element: Element): FieldBox {
  element.scrollIntoView({ block: 'center', inline: 'center' });
  let box = element;
  while (box.parentElement && parseFloat(getComputedStyle(box).borderTopWidth) === 0) {
    box = box.parentElement;
  }
  const { left, right, top, bottom, width, height } = box.getBoundingClientRect();
  const inset = 3;
  const taps = [left + inset, left + width / 2, right - inset]
    .flatMap((x) => [top + inset, bottom - inset].map((y) => ({ x, y })))
    .filter(({ x, y }) => !document.elementFromPoint(x, y)?.closest('button, a'));
  return { height, taps };
}

function parseTappableField(tokens: string[]): Run {
  const target = takeTarget(tokens);
  return async ({ page }) => {
    const field = target(page);
    await expect(field).toBeVisible({ timeout });
    const { height, taps } = await field.evaluate(findFieldBox);
    expect(Math.round(height), 'height of the box around the field').toBeGreaterThanOrEqual(smallestTarget);
    expect(taps, 'free places at the edge of the box').not.toEqual([]);
    for (const { x, y } of taps) {
      await field.blur();
      await page.mouse.click(x, y);
      await expect(field, `a tap at ${Math.round(x)}, ${Math.round(y)}`).toBeFocused({ timeout });
    }
  };
}

const touchSessions = new WeakMap<Page, CDPSession>();
const touchedPages = new WeakSet<Page>();

function parseTouch(tokens: string[]): Run {
  const state = takeValue(tokens);
  if (state !== 'on' && state !== 'off') {
    throw new Error(`"${state}" is neither on nor off.`);
  }
  return async ({ page }) => {
    const session = touchSessions.get(page) ?? (await page.context().newCDPSession(page));
    touchSessions.set(page, session);
    await session.send('Emulation.setTouchEmulationEnabled', { enabled: state === 'on' });
    touchedPages[state === 'on' ? 'add' : 'delete'](page);
  };
}

function parseAxe(tokens: string[]): Run {
  const target: Target = tokens.length > 0 ? takeTarget(tokens) : (page) => page.locator('body');
  return async ({ page }) => {
    await waitUntilLoaded(page);
    await page.evaluate(readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'));
    const violations = await target(page).evaluate(async (element) => {
      const { axe } = window as unknown as { axe: { run: (context: Element) => Promise<AxeResults> } };
      const results = await axe.run(element);
      return results.violations.map(
        ({ id, help, nodes }) => `${id}: ${help} (${nodes.map(({ target }) => target.join(' ')).join(', ')})`,
      );
    });
    if (violations.length > 0) {
      throw new Error(`axe finds:\n${violations.map((violation) => `- ${violation}`).join('\n')}`);
    }
  };
}

function parseStyle(tokens: string[]): Run {
  const target = takeTarget(tokens, 2);
  const property = takeValue(tokens);
  const expected = takeExpected(tokens);
  return async ({ page }) => {
    await expect
      .poll(
        () => target(page).evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property),
        { timeout },
      )
      [typeof expected === 'string' ? 'toContain' : 'toMatch'](expected);
  };
}

type Point = [number, number];

// What "hold" keeps down, until "drop".
const held = new WeakMap<Page, () => Promise<void>>();

// Presses on the middle of an element and moves by so many pixels, then returns how to let go.
async function pressAndMove(source: Locator, x: number, y: number): Promise<() => Promise<void>> {
  await source.scrollIntoViewIfNeeded({ timeout });
  const box = await source.boundingBox({ timeout });
  if (!box) {
    throw new Error('The element is not visible.');
  }
  const page = source.page();
  const [fromX, fromY]: Point = [box.x + box.width / 2, box.y + box.height / 2];
  if (touchedPages.has(page)) {
    const session = touchSessions.get(page)!;
    const touch = (type: 'touchStart' | 'touchMove', part: number) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x: fromX + x * part, y: fromY + y * part }] });
    await touch('touchStart', 0);
    for (const part of [0.2, 0.4, 0.6, 0.8, 1]) {
      await touch('touchMove', part);
    }
    return async () => {
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
  }
  await page.mouse.move(fromX, fromY);
  await page.mouse.down();
  await page.mouse.move(fromX + x, fromY + y, { steps: 5 });
  return () => page.mouse.up();
}

async function dragBy(source: Locator, x: number, y: number) {
  const release = await pressAndMove(source, x, y);
  await release();
}

function describePictures(element: Locator): Promise<string[]> {
  return element.locator('xpath=descendant-or-self::img').evaluateAll((images) =>
    (images as HTMLImageElement[])
      .filter((image) => image.complete && image.naturalWidth > 0)
      .map((image) => {
        const name = image.src.split('/').filter(Boolean).at(-1);
        return `${image.naturalWidth}x${image.naturalHeight} ${name}`;
      }),
  );
}

function isCut(element: Locator): Promise<boolean> {
  return element.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const hides = (overflow: string) => overflow === 'hidden' || overflow === 'clip';
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(parent);
      const frame = parent.getBoundingClientRect();
      if (
        (hides(overflowX) && (box.left < frame.left - 1 || box.right > frame.right + 1)) ||
        (hides(overflowY) && (box.top < frame.top - 1 || box.bottom > frame.bottom + 1))
      ) {
        return true;
      }
    }
    return false;
  });
}

function parsePicture(tokens: string[]): Run {
  const target = takeTarget(tokens, 1);
  const expected = takeExpected(tokens);
  return async ({ page, memory }) => {
    const wanted = typeof expected === 'string' ? insertKept(memory, expected) : expected;
    const pictures = expect.poll(async () => (await describePictures(target(page))).join('\n'), { timeout });
    await (typeof wanted === 'string' ? pictures.toContain(wanted) : pictures.toMatch(wanted));
  };
}

function parseDrag(tokens: string[]): Run {
  const source = takeTarget(tokens);
  const kind = tokens.shift();
  if (kind === 'by') {
    const [x, y] = takeNumbers(tokens);
    return ({ page }) => dragBy(source(page), x, y);
  }
  if (kind !== 'onto') {
    throw new Error('The step needs "onto" and a second element, or "by" and two numbers.');
  }
  const target = takeTarget(tokens);
  return ({ page }) => dragOnto(source(page), target(page));
}

function takeOffset(tokens: string[]): Point {
  if (tokens.shift() !== 'by') {
    throw new Error('The step needs "by" and two numbers.');
  }
  return takeNumbers(tokens);
}

function takeNumbers(tokens: string[]): Point {
  const [x, y] = [Number(takeValue(tokens)), Number(takeValue(tokens))];
  if (!(Number.isFinite(x) && Number.isFinite(y))) {
    throw new Error('"by" needs two numbers, the pixels to the right and down.');
  }
  return [x, y];
}

function parseHold(tokens: string[]): Run {
  const source = takeTarget(tokens);
  const [x, y] = takeOffset(tokens);
  return async ({ page }) => {
    if (held.has(page)) {
      throw new Error('Something is held already, "drop" it first.');
    }
    held.set(page, await pressAndMove(source(page), x, y));
  };
}

async function drop({ page }: PageContext) {
  const release = held.get(page);
  if (!release) {
    throw new Error('Nothing is held, "hold <element> by <x> <y>" comes first.');
  }
  held.delete(page);
  await release();
}

function onTargetWith<Value>(
  takeLast: (tokens: string[]) => Value,
  act: (target: Locator, value: Value) => Promise<unknown>,
) {
  return (tokens: string[]): Run => {
    const target = takeTarget(tokens, 1);
    const value = takeLast(tokens);
    return async ({ page }) => {
      await act(target(page), value);
    };
  };
}

function withValue(act: (context: PageContext, value: string) => Promise<StepOutput | void>) {
  return (tokens: string[]): Run => {
    const value = takeValue(tokens);
    return (context) => act(context, value);
  };
}

// Every verb reads its tokens first and only then returns what to do, so that a typo is found before anything is clicked.
export const verbs: Record<string, Verb> = {
  signin: {
    group: 'Go',
    usage: 'signin',
    summary: 'opens the app and signs in when nobody is',
    parse: () => signIn,
  },
  goto: {
    group: 'Go',
    usage: 'goto <path>',
    summary: 'opens a path of the web app, such as /characters',
    parse: withValue(({ surface, memory }, path) => surface.open(insertKept(memory, path))),
  },
  reload: {
    group: 'Go',
    usage: 'reload',
    summary: 'waits until the page has saved, then loads it again, to prove that something was stored',
    parse:
      () =>
      async ({ page, recorder }) => {
        await recorder.waitUntilQuiet(timeout);
        await page.reload();
      },
  },
  back: {
    group: 'Go',
    usage: 'back',
    summary: 'goes one page back like the button of the browser',
    parse:
      () =>
      async ({ page }) => {
        await page.goBack();
      },
  },
  forward: {
    group: 'Go',
    usage: 'forward',
    summary: 'goes one page forward again, after "back"',
    parse:
      () =>
      async ({ page }) => {
        await page.goForward();
      },
  },
  mail: {
    group: 'Go',
    only: 'web',
    usage: 'mail "<subject>" ["<text before the link>"]',
    summary: 'waits for the newest mail to this person, prints it and opens its first link, or the one after a text',
    parse: (tokens) => {
      const subject = takeValue(tokens);
      const label = tokens.length > 0 ? takeValue(tokens) : undefined;
      return (context) => openMail(context, subject, label);
    },
  },
  'mail-file': {
    group: 'Check',
    only: 'web',
    usage: 'mail-file "<subject>" "<text>"|/<expression>/',
    summary: 'waits for the newest mail to this person and checks name and content of its files, long lines joined',
    parse: (tokens) => {
      const subject = takeValue(tokens);
      const expected = takeExpected(tokens);
      return (context) => checkMailFile(context, subject, expected);
    },
  },
  download: {
    group: 'Check',
    only: 'web',
    usage: 'download <element> "<text>"|/<expression>/',
    summary: 'clicks an element and checks name and content of the file that it saves, long lines joined',
    parse: (tokens) => {
      const target = takeTarget(tokens, 1);
      const expected = takeExpected(tokens);
      return (context) => checkDownload(context, target, expected);
    },
  },
  'no-mail': {
    group: 'Check',
    usage: 'no-mail "<subject>"',
    summary: 'passes when no mail to this person has it in the subject by now, so wait for a later mail first',
    parse: withValue(expectNoMail),
  },
  size: {
    group: 'Go',
    usage: 'size <width> <height>',
    summary: 'size of the window, 1440 900 at the start',
    parse: (tokens) => {
      const [width, height] = [Number(takeValue(tokens)), Number(takeValue(tokens))];
      if (!(width > 0 && height > 0)) {
        throw new Error('The size needs two numbers.');
      }
      return ({ surface }) => surface.resize(width, height);
    },
  },
  touch: {
    group: 'Go',
    usage: 'touch on|off',
    summary: 'a finger instead of a mouse, as on a phone: (pointer: coarse) applies, until the end of the drive',
    parse: parseTouch,
  },
  offline: {
    group: 'Go',
    usage: 'offline',
    summary: 'cuts the connection of this window',
    parse:
      () =>
      ({ surface }) =>
        surface.setOffline(true),
  },
  online: {
    group: 'Go',
    usage: 'online',
    summary: 'gives the connection back',
    parse:
      () =>
      ({ surface }) =>
        surface.setOffline(false),
  },
  click: {
    group: 'Act',
    usage: 'click <element>',
    summary: 'clicks it',
    parse: onTarget((target) => target.click({ timeout })),
  },
  hover: {
    group: 'Act',
    usage: 'hover <element>',
    summary: 'moves the mouse onto it',
    parse: onTarget((target) => target.hover({ timeout })),
  },
  'force-click': {
    group: 'Act',
    usage: 'force-click <element>',
    summary: 'clicks it although it says it is disabled, to prove that nothing happens',
    parse: onTarget((target) => target.click({ timeout, force: true })),
  },
  'click-top': {
    group: 'Act',
    usage: 'click-top <element>',
    summary: 'clicks the middle of its upper edge, whatever lies there, to prove that nothing above it takes the click',
    parse: onTarget(clickTop),
  },
  focus: {
    group: 'Act',
    usage: 'focus <element>',
    summary: 'gives it the keyboard, to go on with "press"',
    parse: onTarget((target) => target.focus({ timeout })),
  },
  drag: {
    group: 'Act',
    usage: 'drag <element> onto <element> | by <x> <y>',
    summary:
      'drags a row by its handle to the place of another, or from its middle by so many pixels, with "touch on" by a finger',
    parse: parseDrag,
  },
  hold: {
    group: 'Act',
    usage: 'hold <element> by <x> <y>',
    summary: 'like "drag", but keeps the button or finger down, to look at the page during a drag, until "drop"',
    parse: parseHold,
  },
  drop: {
    group: 'Act',
    usage: 'drop',
    summary: 'lets go of what "hold" keeps down, also after "press "Escape"" has cancelled the drag',
    parse: () => drop,
  },
  scroll: {
    group: 'Act',
    usage: 'scroll <element>',
    summary: 'brings it into view',
    parse: onTarget((target) => target.scrollIntoViewIfNeeded({ timeout })),
  },
  fill: {
    group: 'Act',
    usage: 'fill <element> "<text>"',
    summary: 'replaces the text of a field',
    parse: onTargetWith(takeValue, (target, text) => target.fill(text, { timeout })),
  },
  'fill-times': {
    group: 'Act',
    usage: 'fill-times <element> <count> "<text>"',
    summary: 'fills a field with the text repeated, to reach a limit of its length',
    parse: (tokens) => {
      const target = takeTarget(tokens, 2);
      const count = Number(takeValue(tokens));
      if (!(Number.isInteger(count) && count > 0)) {
        throw new Error('The number of repetitions is a whole number above 0.');
      }
      const text = takeValue(tokens).repeat(count);
      return async ({ page }) => {
        await target(page).fill(text, { timeout });
      };
    },
  },
  type: {
    group: 'Act',
    usage: 'type "<text>"',
    summary: 'types into the focused element',
    parse: withValue(({ page }, text) => page.keyboard.type(text)),
  },
  press: {
    group: 'Act',
    usage: 'press "<key>"',
    summary: 'presses a key, such as Enter or "ControlOrMeta+p"',
    // Held as long as a person holds it: a radio group chooses only while the arrow key is still down.
    parse: withValue(({ page }, key) => page.keyboard.press(key, { delay: 50 })),
  },
  upload: {
    group: 'Act',
    usage: 'upload <element> "<file>"',
    summary: 'clicks the button that opens the file dialog and chooses the file, relative to the repository',
    parse: onTargetWith(takeValue, async (target, file) => {
      const path = resolve(repository, file);
      const chooserOpens = target.page().waitForEvent('filechooser', { timeout });
      const [chooser] = await Promise.all([chooserOpens, target.click({ timeout })]);
      await chooser.setFiles(path);
    }),
  },
  see: {
    group: 'Check',
    usage: 'see <element>',
    summary: 'waits up to 10 seconds until it is visible',
    parse: onTarget((target) => expect(target).toBeVisible({ timeout })),
  },
  gone: {
    group: 'Check',
    usage: 'gone <element>',
    summary: 'waits until it is not on the page',
    parse: onTarget((target) => expect(target).toHaveCount(0, { timeout })),
  },
  disabled: {
    group: 'Check',
    usage: 'disabled <element>',
    summary: 'waits until it cannot be used',
    parse: onTarget((target) => expect(target).toBeDisabled({ timeout })),
  },
  uncut: {
    group: 'Check',
    usage: 'uncut <element>',
    summary: 'waits until no frame around it cuts a part of it off',
    parse: onTarget(async (target) => {
      await expect(target).toBeVisible({ timeout });
      await expect.poll(() => isCut(target), { timeout, message: 'A frame around it cuts it off' }).toBe(false);
    }),
  },
  text: {
    group: 'Check',
    usage: 'text <element> <expected>',
    summary: 'waits until it contains the text',
    parse: onTargetWith(takeExpected, (target, expected) => expect(target).toContainText(expected, { timeout })),
  },
  value: {
    group: 'Check',
    usage: 'value <element> <expected>',
    summary: 'waits until the field has the value',
    parse: onTargetWith(takeExpected, (target, expected) => expect(target).toHaveValue(expected, { timeout })),
  },
  focused: {
    group: 'Check',
    usage: 'focused <element>',
    summary: 'waits until it has the keyboard',
    parse: onTarget((target) => expect(target).toBeFocused({ timeout })),
  },
  checked: {
    group: 'Check',
    usage: 'checked <element>',
    summary: 'waits until the checkbox or radio is chosen',
    parse: onTarget((target) => expect(target).toBeChecked({ timeout })),
  },
  unchecked: {
    group: 'Check',
    usage: 'unchecked <element>',
    summary: 'waits until the checkbox or radio is not chosen',
    parse: onTarget((target) => expect(target).not.toBeChecked({ timeout })),
  },
  pressed: {
    group: 'Check',
    usage: 'pressed <element>',
    summary: 'waits until the toggle button is on',
    parse: onTarget((target) => expect(target).toHaveAttribute('aria-pressed', 'true', { timeout })),
  },
  unpressed: {
    group: 'Check',
    usage: 'unpressed <element>',
    summary: 'waits until the toggle button is off',
    parse: onTarget((target) => expect(target).toHaveAttribute('aria-pressed', 'false', { timeout })),
  },
  description: {
    group: 'Check',
    usage: 'description <element> <expected>',
    summary: 'waits until a screen reader gets this as its description',
    parse: onTargetWith(takeExpected, (target, expected) =>
      expect(target).toHaveAccessibleDescription(
        typeof expected === 'string' ? new RegExp(RegExp.escape(expected)) : expected,
        { timeout },
      ),
    ),
  },
  picture: {
    group: 'Check',
    usage: 'picture <element> <expected>',
    summary: 'waits until it shows a loaded picture, described as "<width>x<height> <last part of its address>"',
    parse: parsePicture,
  },
  url: {
    group: 'Check',
    usage: 'url <expected>',
    summary: 'waits until the address contains it',
    parse: (tokens) => {
      const expected = takeExpected(tokens);
      const pattern = typeof expected === 'string' ? new RegExp(RegExp.escape(expected)) : expected;
      return ({ page }) => expect.poll(() => page.url(), { timeout }).toMatch(pattern);
    },
  },
  style: {
    group: 'Check',
    usage: 'style <element> <property> <expected>',
    summary: 'waits until the computed CSS property contains it, also a custom property such as --accent',
    parse: parseStyle,
  },
  fits: {
    group: 'Check',
    usage: 'fits <element>',
    summary: 'waits until it is completely in the window, at scroll position 0',
    parse: parseFits,
  },
  unscrolled: {
    group: 'Check',
    usage: 'unscrolled <element>',
    summary: 'waits until neither it nor a frame inside it scrolls sideways or cuts something off at its side',
    parse: parseUnscrolled,
  },
  above: {
    group: 'Check',
    usage: 'above <element> <element>',
    summary: 'waits until the first ends above where the second starts',
    parse: parseAbove,
  },
  aligned: {
    group: 'Check',
    usage: 'aligned <element> <element>',
    summary: 'waits until both have their middle at the same height, as in one line',
    parse: parseAligned,
  },
  beside: {
    group: 'Check',
    usage: 'beside <element> <element> <pixels>',
    summary: 'waits until the second starts directly right of the first, at most so many pixels away',
    parse: parseBeside,
  },
  flush: {
    group: 'Check',
    usage: 'flush <element> <element>',
    summary: 'waits until both start at the same left edge, as in one column',
    parse: parseFlush,
  },
  unbroken: {
    group: 'Check',
    usage: 'unbroken <element>',
    summary: 'waits until its text stands in one line, to prove that no number or word is broken',
    parse: parseUnbroken,
  },
  'max-height': {
    group: 'Check',
    usage: 'max-height <element> <pixels>',
    summary: 'waits until every element that matches is at most so high, such as all rows of a list',
    parse: onTargetWith(takePixels, checkMaxHeight),
  },
  'min-width': {
    group: 'Check',
    usage: 'min-width <element> <pixels>',
    summary: 'waits until it is at least so wide, such as a text that uses the room of the page',
    parse: onTargetWith(takePixels, checkMinWidth),
  },
  framed: {
    group: 'Check',
    usage: 'framed <element>',
    summary:
      'waits until it and its focus ring lie completely inside the box with a border around it, such as its card',
    parse: parseFramed,
  },
  place: {
    group: 'Check',
    usage: 'place <name> <element>',
    summary: 'keeps where it stands now',
    parse: parsePlace,
  },
  unmoved: {
    group: 'Check',
    usage: 'unmoved <name> <element>',
    summary: 'waits until it stands where "place <name>" found it, to prove that nothing jumped',
    parse: parseUnmoved,
  },
  tappable: {
    group: 'Check',
    usage: 'tappable <element>',
    summary: 'a tap anywhere in 44 x 44 px around its middle hits it or its label',
    parse: parseTappable,
  },
  'tappable-field': {
    group: 'Check',
    usage: 'tappable-field <element>',
    summary: 'a tap at any edge of the box around this text field gives it the keyboard, and the box is 44 px high',
    parse: parseTappableField,
  },
  axe: {
    group: 'Check',
    usage: 'axe [<element>]',
    summary: 'no violation of the accessibility rules of axe-core in it, or on the whole page',
    parse: parseAxe,
  },
  page: {
    group: 'Check',
    usage: 'page <path>',
    summary: 'opens it: h1, "Areas", no "Not found", not refused, no errors, no sideways scroll',
    goesOn: true,
    parse: withValue((context, path) => checkPage(context, insertKept(context.memory, path))),
  },
  paper: {
    group: 'Check',
    usage: 'paper [<pages> [A4|Letter]]',
    summary: 'the print view: nothing cut off or under 6 pt, so many pages of this size',
    parse: parsePaper,
  },
  graphql: {
    group: 'Call the server',
    usage: 'graphql <query> [variables <json>]',
    summary: 'asks the API as this person. src/schema.graphql lists the fields',
    parseApi: parseCall('graphql'),
  },
  tools: {
    group: 'Call the server',
    usage: 'tools [<tool>]',
    summary: 'lists the MCP tools, or describes one with its input',
    parseApi: (rest) => (context) => describeTools(context, rest.trim() || undefined),
  },
  mcp: {
    group: 'Call the server',
    usage: 'mcp <tool> [<json>]',
    summary: 'calls an MCP tool of the server, like an agent outside the Studio',
    parseApi: parseCall('mcp'),
  },
  agent: {
    group: 'Call the server',
    only: 'studio',
    usage: 'agent <tool> [<json>]',
    summary: 'calls a tool as the running agent of the Studio, also those that steer the app',
    parseApi: parseCall('agent'),
  },
  prompt: {
    group: 'Call the server',
    only: 'studio',
    usage: 'prompt',
    summary: 'the last prompt the stand-in got for a picture, for "answer" and "lacks"',
    parseApi: (rest) => {
      takeOnly(rest, () => undefined);
      return readAgentPrompt;
    },
  },
  http: {
    group: 'Call the server',
    usage: 'http <METHOD> <path> [<json>|@<folder>]',
    summary: 'any other endpoint. @ sends a rule plugin or content pack as a zip',
    parseApi: parseCall('http'),
  },
  cli: {
    group: 'Call the server',
    usage: 'cli upload <folder|zip> [--dry-run]',
    summary: 'runs the real lorewyrm command as the package publisher. Its output is the answer',
    parseApi: parseCall('cli'),
  },
  refused: {
    group: 'Call the server',
    usage: 'refused <expected> <call>',
    summary: 'passes only when graphql, mcp, http or cli is refused with this message',
    parseApi: (rest) => {
      const [expected] = tokenize(rest);
      if (!isName(expected)) {
        throw new Error('The step is missing why the call is refused.');
      }
      return parseRefused(parseName(expected).name!, rest.trim().slice(expected!.length));
    },
  },
  answer: {
    group: 'Call the server',
    usage: 'answer <expected>',
    summary: 'the last answer contains it',
    parseApi: (rest) => checkAnswer(takeOnly(rest, takeExpected), true),
  },
  lacks: {
    group: 'Call the server',
    usage: 'lacks <expected>',
    summary: 'the last answer does not contain it',
    parseApi: (rest) => checkAnswer(takeOnly(rest, takeExpected), false),
  },
  keep: {
    group: 'Call the server',
    usage: 'keep <name> <field>…',
    summary: 'keeps a value of the last answer as <name> for later calls and goto',
    parseApi: (rest) => {
      const [name, ...path] = tokenize(rest);
      if (!name || !/^[a-z][\w-]*$/.test(name)) {
        throw new Error('The name starts with a small letter.');
      }
      return keepValue(
        name,
        path.map((token): PathPart => (token.startsWith('"') ? { entry: unquote(token) } : { key: token })),
      );
    },
  },
  shot: {
    group: 'Look',
    usage: 'shot <name>',
    summary: 'screenshot and accessibility tree as evidence',
    parse: (tokens) => {
      const name = takeFileName(tokens);
      return async (context) => {
        await waitUntilLoaded(context.page);
        return capture(context, name);
      };
    },
  },
  aria: {
    group: 'Look',
    usage: 'aria [<element>]',
    summary: 'prints the accessibility tree. This is how you find roles and names',
    parse: (tokens) => {
      const target: Target = tokens.length > 0 ? takeTarget(tokens) : (page) => page.locator('body');
      return async ({ page }) => {
        await waitUntilLoaded(page);
        return { text: await target(page).ariaSnapshot({ timeout }) };
      };
    },
  },
  info: {
    group: 'Look',
    usage: 'info',
    summary: 'person, address, title, h1, open dialogs, window',
    parse: () => describePage,
  },
  settle: {
    group: 'Look',
    usage: 'settle',
    summary: 'waits until nothing loads for half a second, fails when the page never stops',
    parse: () => settle,
  },
  network: {
    group: 'Debug',
    usage: 'network [none]',
    summary:
      'requests since the last "network": status, duration, GraphQL operation (the last 500). "none" fails when there is one',
    parse: (tokens) => {
      const expectsNone = tokens[0] === 'none' && tokens.shift() !== undefined;
      return async ({ recorder }) => {
        if (expectsNone) {
          await recorder.waitUntilQuiet(timeout);
        }
        const requests = recorder.takeRequests();
        const text = requests.map(renderRequest).join('\n') || 'No requests.';
        if (expectsNone && requests.length > 0) {
          throw new Error(`The drive expected no request, but the page made these:\n${text}`);
        }
        return { text, data: requests };
      };
    },
  },
  'expect-error': {
    group: 'Check',
    usage: 'expect-error <expected>',
    summary: 'waits for an error of the page that contains it and takes it off, so that it does not fail the drive',
    parse: (tokens) => {
      const expected = takeExpected(tokens);
      return async ({ recorder }) => {
        const found: string[] = [];
        await expect
          .poll(() => found.push(...recorder.takeErrorsMatching(expected)), {
            timeout,
            message: `no error of the page with ${String(expected)}`,
          })
          .toBeGreaterThan(0);
        return { text: found.map((error) => `     ${error}`).join('\n'), data: found };
      };
    },
  },
  console: {
    group: 'Debug',
    usage: 'console',
    summary: 'console and uncaught errors since the last "console" (the last 500)',
    parse:
      () =>
      async ({ recorder }) => {
        const messages = recorder.takeConsole();
        const lines = messages.map(({ type, text, url }) => `${type}: ${text}${url ? ` (${url})` : ''}`);
        return { text: lines.join('\n') || 'The console is empty.', data: messages };
      },
  },
  eval: {
    group: 'Debug',
    usage: 'eval "<expression>"',
    summary: 'value of a JavaScript expression. To look, never to change something',
    parse: withValue(async ({ page }, expression) => {
      const data: unknown = await page.evaluate(expression);
      return { text: JSON.stringify(data, null, 2) ?? 'undefined', data };
    }),
  },
  trace: {
    group: 'Debug',
    usage: 'trace start | trace stop <name>',
    summary: 'records every step with pictures, network and timing',
    parse: (tokens) => {
      const action = takeValue(tokens);
      if (action === 'start') {
        return async ({ page }) => {
          await page.context().tracing.start({ screenshots: true, snapshots: true });
        };
      }
      if (action !== 'stop') {
        throw new Error(`"${action}" is neither start nor stop.`);
      }
      const name = takeFileName(tokens);
      return async ({ page, folder }) => {
        const path = join(folder, `${name}.zip`);
        await page.context().tracing.stop({ path });
        return { text: `     ${path}, open it with: npx playwright show-trace <file>`, data: { files: [path] } };
      };
    },
  },
};

export function describeSteps(): string {
  const groups = Map.groupBy(Object.values(verbs), ({ group }) => group);
  const lines = [...groups].map(
    ([group, entries]) =>
      `${group}\n${entries.map(({ usage, summary }) => `  ${usage.padEnd(41)}${summary}`).join('\n')}`,
  );
  return `Steps for do (one argument each), drive (one line each) and the journeys. # starts a comment.

${lines.join('\n\n')}

Element     [in <role> <name>]… [first|last] <role> [<name>]
Role        an ARIA role (button, link, textbox, dialog, …), h1 to h6, or text
Name        "part of the name", ="the exact name" or /a regular expression/
Expected    "part of the text" or /a regular expression/, always the last part of the step

page        tries every width from 375 to 1920 px, the Studio only 1024 px. The steps after a failed one still run.
paper       with a number counts the pages of the PDF, printed with the page size of the document. All are A4
            or all Letter, with a format they are that one. There is a PDF only in the web app.
offline     lasts until "online", a failed step, or a drive with another feature name. After a "reload" the web app says
            "Offline", the Studio stays as it is. Both log errors for what they cannot load, see "expect-error".

Examples    click in navigation "Campaign modes" link "Plan"
            text in region "I lead" link /The Sunken Crown/ "Aerthos"
            text status "Saved"          the only status on the page contains "Saved"
            mcp list_campaigns
            keep campaign "The Dimming Lamps" id      the entry with this value in one of its fields, its id
            mcp get_campaign {"campaignId":"<campaign>"}
            refused "Not found" mcp get_campaign {"campaignId":"<campaign>"}`;
}

export function parseStep(line: string, surface: SurfaceName = 'web'): Step {
  const [name = '', ...tokens] = tokenize(line);
  if (!Object.hasOwn(verbs, name)) {
    const known = Object.keys(verbs);
    throw new Error(`Unknown step "${name}".${didYouMean(name, known)} Steps: ${known.join(', ')}.`);
  }
  const verb = verbs[name]!;
  const { usage } = verb;
  if (verb.only && verb.only !== surface) {
    throw new Error(`"${name}" only works with --on ${verb.only}.`);
  }
  try {
    if ('parseApi' in verb) {
      return { line, needsPage: verb.only !== undefined, run: verb.parseApi(line.slice(name.length).trim()) };
    }
    const run = verb.parse(tokens);
    if (tokens.length > 0) {
      throw new Error(`Not understood at the end of the step: ${tokens.join(' ')}`);
    }
    return { line, needsPage: true, goesOn: verb.goesOn, run };
  } catch (error) {
    throw new Error(`${(error as Error).message} Expected: ${usage}`, { cause: error });
  }
}

export function parseSteps(script: string, surface: SurfaceName = 'web'): Step[] {
  const problems: { step: string; error: string }[] = [];
  const steps = script
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .flatMap((line) => {
      try {
        return [parseStep(line, surface)];
      } catch (error) {
        problems.push({ step: line, error: (error as Error).message });
        return [];
      }
    });
  const next = `Nothing was run. Correct the steps and run all of them again. All steps: ${cliScript} help steps`;
  if (problems.length > 0) {
    const text = problems.map(({ step, error }) => `FAIL ${step}\n     ${error}`).join('\n');
    throw new CliError(text, next, { exitCode: 2, data: { problems } });
  }
  if (steps.length === 0) {
    throw new CliError('There is no step to run.', next, { exitCode: 2 });
  }
  return steps;
}

const advice: [RegExp, string][] = [
  [
    /strict mode violation/,
    'Several elements match. Narrow the element with in <role> "<name>", ="the exact name" or /a regular expression/, or take "first" when any of them is right, "last" for the later of two equal ones.',
  ],
  [/still loads data|Loading/, 'Look at "network" and "console", and at: logs server'],
  [/start tracing|Tracing has/, 'Record with "trace start" first and end each recording with one "trace stop <name>".'],
  [/ERR_CONNECTION|ECONNREFUSED/, `The app does not answer. Run: ${cliScript} doctor`],
  [/Port 47813/, 'It stayed in use for two minutes. Close the other sign-in and run it again.'],
  [/filechooser/, 'The element opens no file dialog. Name the button that does.'],
  [/ENOENT/, 'The file does not exist. Paths are relative to the root of the repository.'],
  [/page\.evaluate/, 'The expression is not valid JavaScript or threw an error in the page.'],
  [/no mail to/, 'Look at "network" for the step that sends it, and at: logs server'],
];
function freeFailureName(folder: string): string {
  let number = 1;
  while (existsSync(join(folder, `failure-${number}.png`))) {
    number += 1;
  }
  return `failure-${number}`;
}

const apiOtherwise = `Not expected. Look at: ${cliScript} logs server, and: ${cliScript} help steps`;
const otherwise =
  'Read failure.aria.txt in the evidence folder for the roles and names on the page, or run "aria". When the page was still changing, "see" what you wait for first.';

export async function runSteps(stepContext: StepContext, steps: Step[]): Promise<StepResult[]> {
  const { surface } = stepContext;
  // The caller opens a surface as soon as one step needs a page.
  const context = {
    ...stepContext,
    agent: surface?.agent,
    agentPrompt: surface?.agentPrompt,
    page: surface?.page,
    recorder: surface?.recorder,
  } as PageContext;
  const results: StepResult[] = [];
  for (const { line, needsPage, goesOn, run } of steps) {
    try {
      results.push({ step: line, ok: true, ...(await run(context)) });
    } catch (failure) {
      const error = stripVTControlCharacters((failure as Error).message);
      const known = failure instanceof CliError ? failure.next : undefined;
      const next =
        known ??
        (needsPage ? undefined : apiOtherwise) ??
        advice.find(([pattern]) => pattern.test(error))?.[1] ??
        otherwise;
      const name = goesOn ? freeFailureName(context.folder) : 'failure';
      const captured = surface && (await capture(context, name).catch(() => undefined));
      const picture = goesOn && captured ? `\n     picture: ${join(context.folder, name)}.png` : '';
      results.push({
        step: line,
        ok: false,
        error: `${error}${picture}`,
        next,
        url: surface?.page.url(),
        data: captured?.data,
      });
      if (!goesOn) {
        break;
      }
    }
  }
  return results;
}
