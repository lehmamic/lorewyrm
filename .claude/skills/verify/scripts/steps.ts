import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

import { people, type Person } from './issuer.ts';

export type StepContext = {
  page: Page;
  person: Person;
  webUrl: string;
  mailUrl: string;
  folder: string;
  print: (text: string) => void;
};
type Role = Parameters<Page['getByRole']>[0];
type Name = { name?: string | RegExp; exact?: boolean };

const timeout = 10_000;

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

function takeTarget(page: Page, tokens: string[]): Locator {
  let scope: Page | Locator = page;
  for (;;) {
    const isScope = tokens[0] === 'in' && tokens.shift() !== undefined;
    const isFirst = tokens[0] === 'first' && tokens.shift() !== undefined;
    const role = tokens.shift();
    if (!role) {
      throw new Error('The step names no element. Expected: [in <role> "<name>"] [first] <role> "<name>"');
    }
    const { name, exact } = parseName(isName(tokens[0]) ? tokens.shift() : undefined);
    const level = /^h([1-6])$/.exec(role)?.[1];
    const found: Locator =
      role === 'text'
        ? scope.getByText(name ?? '', { exact })
        : level
          ? scope.getByRole('heading', { name, exact, level: Number(level) })
          : scope.getByRole(role as Role, { name, exact });
    const locator: Locator = isFirst ? found.first() : found;
    if (!isScope) {
      return locator;
    }
    scope = locator;
  }
}

function takeValue(tokens: string[]): string {
  const token = tokens.shift();
  if (token === undefined) {
    throw new Error('The step is missing its last value.');
  }
  return unquote(token);
}

async function capture({ page, folder, print }: StepContext, name: string) {
  if (!/^[\w-]+$/.test(name)) {
    throw new Error('A shot is named with letters, digits, "-" and "_" only.');
  }
  mkdirSync(folder, { recursive: true });
  const path = join(folder, name);
  await page.screenshot({ path: `${path}.png`, animations: 'disabled' });
  writeFileSync(`${path}.aria.txt`, `${page.url()}\n\n${await page.locator('body').ariaSnapshot()}\n`);
  print(`     ${path}.png and .aria.txt`);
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

async function openMail({ page, person, mailUrl, print }: StepContext, subject: string) {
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
  print(text.trimEnd());
  const link = /https?:\/\/\S+/.exec(text)?.[0];
  if (!link) {
    throw new Error('The mail has no link.');
  }
  await page.goto(link);
}

async function runStep(context: StepContext, line: string): Promise<void> {
  const { page, webUrl, print } = context;
  const [verb, ...tokens] = tokenize(line);
  const target = () => takeTarget(page, tokens);

  switch (verb) {
    case 'signin':
      await signIn(context);
      break;
    case 'goto':
      await page.goto(new URL(takeValue(tokens), webUrl).href);
      break;
    case 'mail':
      await openMail(context, takeValue(tokens));
      break;
    case 'reload':
      await page.reload();
      break;
    case 'click':
      await target().click({ timeout });
      break;
    case 'fill': {
      const field = target();
      await field.fill(takeValue(tokens), { timeout });
      break;
    }
    case 'type':
      await page.keyboard.type(takeValue(tokens));
      break;
    case 'press':
      await page.keyboard.press(takeValue(tokens));
      break;
    case 'see':
      await expect(target()).toBeVisible({ timeout });
      break;
    case 'gone':
      await expect(target()).toHaveCount(0, { timeout });
      break;
    case 'text':
    case 'value': {
      const element = target();
      const { name: expected = '' } = parseName(tokens.shift());
      await (verb === 'text'
        ? expect(element).toContainText(expected, { timeout })
        : expect(element).toHaveValue(expected, { timeout }));
      break;
    }
    case 'url': {
      const { name: expected = '' } = parseName(tokens.shift());
      await expect
        .poll(() => page.url(), { timeout })
        .toMatch(typeof expected === 'string' ? new RegExp(RegExp.escape(expected)) : expected);
      break;
    }
    case 'size':
      await page.setViewportSize({ width: Number(takeValue(tokens)), height: Number(takeValue(tokens)) });
      break;
    case 'shot':
      await waitUntilLoaded(page);
      await capture(context, takeValue(tokens));
      break;
    case 'aria':
      await waitUntilLoaded(page);
      print(await (tokens.length > 0 ? target() : page.locator('body')).ariaSnapshot());
      break;
    default:
      throw new Error(`Unknown step "${verb}". See "Steps" in .claude/skills/verify/SKILL.md.`);
  }
  if (tokens.length > 0) {
    throw new Error(`Not understood at the end of the step: ${tokens.join(' ')}`);
  }
}

export async function runSteps(context: StepContext, script: string): Promise<boolean> {
  const lines = script
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  for (const line of lines) {
    try {
      await runStep(context, line);
      context.print(`ok   ${line}`);
    } catch (error) {
      const message = (error as Error).message.replaceAll(/\u001b\[\d+m/g, '');
      context.print(`FAIL ${line}\n${message}\n     at ${context.page.url()}`);
      await capture(context, 'failure');
      return false;
    }
  }
  return true;
}
