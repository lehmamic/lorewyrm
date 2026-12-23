import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

import { expect, type Locator, type Page } from '@playwright/test';

import { CliError, didYouMean, script as cliScript } from './cli.ts';
import { repository } from './instance.ts';
import { people, type Person } from './issuer.ts';
import { type Recorder, renderRequest } from './recorder.ts';
import type { StepResult } from './report.ts';

export type StepContext = {
  page: Page;
  recorder: Recorder;
  person: Person;
  webUrl: string;
  mailUrl: string;
  folder: string;
};
type Role = Parameters<Page['getByRole']>[0];
type Name = { name?: string | RegExp; exact?: boolean };
type Target = (page: Page) => Locator;
type StepOutput = { text: string; data?: unknown };
type Run = (context: StepContext) => Promise<StepOutput | void>;
type Verb = { group: string; usage: string; summary: string; parse: (tokens: string[]) => Run };
export type Step = { line: string; run: Run };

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
    const isFirst = tokens[0] === 'first' && tokens.shift() !== undefined;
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
          ? parent(page).getByText(name!, { exact })
          : level
            ? parent(page).getByRole('heading', { name, exact, level: Number(level) })
            : parent(page).getByRole(role as Role, { name, exact });
      return isFirst ? found.first() : found;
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

async function capture({ page, folder }: StepContext, name: string): Promise<StepOutput> {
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

async function signIn({ page, person, webUrl }: StepContext) {
  await page.goto(webUrl);
  const button = page.getByRole('button', { name: 'Sign in' });
  const navigation = page.getByRole('navigation', { name: 'Areas' });
  await expect(button.or(navigation)).toBeVisible({ timeout });
  if (await button.isVisible()) {
    await button.click();
    await page.getByRole('button', { name: people[person].name }).click({ timeout });
  }
  await expect(navigation).toBeVisible({ timeout });
}

async function openMail({ page, person, mailUrl }: StepContext, subject: string): Promise<StepOutput> {
  const query = encodeURIComponent(`to:"${people[person].email}" subject:"${subject}"`);
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        const found = await (await fetch(`${mailUrl}/api/v1/search?query=${query}`)).json();
        id = (found as { messages: { ID: string }[] }).messages[0]?.ID;
        return id;
      },
      { timeout: 20_000, message: `no mail to ${people[person].email} with "${subject}" in the subject` },
    )
    .toBeDefined();
  const { Text: text } = (await (await fetch(`${mailUrl}/api/v1/message/${id}`)).json()) as { Text: string };
  const link = /https?:\/\/\S+/.exec(text)?.[0];
  if (!link) {
    throw new Error('The mail has no link.');
  }
  await page.goto(link);
  return { text: text.trimEnd(), data: { mail: text, link } };
}

async function settle({ page, recorder }: StepContext) {
  await waitUntilLoaded(page);
  await recorder.waitUntilQuiet(timeout);
  await waitUntilLoaded(page);
}

async function describePage({ page, person }: StepContext): Promise<StepOutput> {
  const h1 = await page.getByRole('heading', { level: 1 }).allInnerTexts();
  const openDialogs = await page.getByRole('dialog').count();
  const size = page.viewportSize();
  const data = { person, name: people[person].name, url: page.url(), title: await page.title(), h1, openDialogs, size };
  return {
    text: `${data.name} (${person}) at ${data.url}
title "${data.title}", h1 ${JSON.stringify(h1)}, ${openDialogs} open dialogs, ${size?.width} x ${size?.height}`,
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

function withValue(act: (context: StepContext, value: string) => Promise<StepOutput | void>) {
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
    parse: withValue(async ({ page, webUrl }, path) => {
      await page.goto(new URL(path, webUrl).href);
    }),
  },
  reload: {
    group: 'Go',
    usage: 'reload',
    summary: 'loads the page again, to prove that something was stored',
    parse:
      () =>
      async ({ page }) => {
        await page.reload();
      },
  },
  mail: {
    group: 'Go',
    usage: 'mail "<subject>"',
    summary: 'waits for the newest mail to this person, prints it and opens its link',
    parse: withValue(openMail),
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
      return ({ page }) => page.setViewportSize({ width, height });
    },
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
    parse: withValue(({ page }, key) => page.keyboard.press(key)),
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
    usage: 'network',
    summary: 'requests since the last "network": status, duration, GraphQL operation (the last 500)',
    parse:
      () =>
      async ({ recorder }) => {
        const requests = recorder.takeRequests();
        return { text: requests.map(renderRequest).join('\n') || 'No requests.', data: requests };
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
      `${group}\n${entries.map(({ usage, summary }) => `  ${usage.padEnd(33)}${summary}`).join('\n')}`,
  );
  return `Steps for do (one argument each), drive (one line each) and the journeys. # starts a comment.

${lines.join('\n\n')}

Element     [in <role> <name>]… [first] <role> [<name>]
Role        an ARIA role (button, link, textbox, dialog, …), h1 to h6, or text
Name        "part of the name", ="the exact name" or /a regular expression/
Expected    "part of the text" or /a regular expression/, always the last part of the step

Examples    click in navigation "Campaign modes" link "Plan"
            text in region "I lead" link /The Sunken Crown/ "Aerthos"
            text status "Saved"          the only status on the page contains "Saved"`;
}

export function parseStep(line: string): Step {
  const [name = '', ...tokens] = tokenize(line);
  if (!Object.hasOwn(verbs, name)) {
    const known = Object.keys(verbs);
    throw new Error(`Unknown step "${name}".${didYouMean(name, known)} Steps: ${known.join(', ')}.`);
  }
  const { usage, parse } = verbs[name]!;
  try {
    const run = parse(tokens);
    if (tokens.length > 0) {
      throw new Error(`Not understood at the end of the step: ${tokens.join(' ')}`);
    }
    return { line, run };
  } catch (error) {
    throw new Error(`${(error as Error).message} Expected: ${usage}`, { cause: error });
  }
}

export function parseSteps(script: string): Step[] {
  const problems: { step: string; error: string }[] = [];
  const steps = script
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .flatMap((line) => {
      try {
        return [parseStep(line)];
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
    'Several elements match. Narrow the element with in <role> "<name>", ="the exact name" or /a regular expression/, or take "first" when any of them is right.',
  ],
  [/still loads data|Loading/, 'Look at "network" and "console", and at: logs server'],
  [/start tracing|Tracing has/, 'Record with "trace start" first and end each recording with one "trace stop <name>".'],
  [/ERR_CONNECTION|ECONNREFUSED/, `The app does not answer. Run: ${cliScript} doctor`],
  [/filechooser/, 'The element opens no file dialog. Name the button that does.'],
  [/ENOENT/, 'The file does not exist. Paths are relative to the root of the repository.'],
  [/page\.evaluate/, 'The expression is not valid JavaScript or threw an error in the page.'],
  [/no mail to/, 'Look at "network" for the step that sends it, and at: logs server'],
];
const otherwise =
  'Read failure.aria.txt in the evidence folder for the roles and names on the page, or run "aria". When the page was still changing, "see" what you wait for first.';

export async function runSteps(context: StepContext, steps: Step[]): Promise<StepResult[]> {
  const results: StepResult[] = [];
  for (const { line, run } of steps) {
    try {
      results.push({ step: line, ok: true, ...(await run(context)) });
    } catch (failure) {
      const error = stripVTControlCharacters((failure as Error).message);
      const next = advice.find(([pattern]) => pattern.test(error))?.[1] ?? otherwise;
      const { data } = await capture(context, 'failure');
      results.push({ step: line, ok: false, error, next, data });
      break;
    }
  }
  return results;
}
