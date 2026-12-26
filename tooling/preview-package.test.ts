import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { type Browser, chromium, expect as expectPage, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type CliConsumer, installCliPackage } from './cli-consumer.ts';

const fixtures = resolve(import.meta.dirname, '../src/packages/plugin-api/fixtures');
const patient = expectPage.configure({ timeout: 20_000 });

let consumer: CliConsumer;
let browser: Browser;
let chrome: string;
const running: ChildProcess[] = [];
const pageErrors: string[] = [];

async function headlessShell(): Promise<string> {
  const server = await chromium.launchServer();
  const executable = server.process().spawnfile;
  await server.close();
  if (process.platform !== 'linux') {
    return executable;
  }
  // Why: Chrome cannot start its sandbox on the runners of CI.
  const script = join(consumer.folder, 'chrome-without-sandbox');
  writeFileSync(script, `#!/bin/sh\nexec "${executable}" --no-sandbox "$@"\n`);
  chmodSync(script, 0o755);
  return script;
}

beforeAll(async () => {
  consumer = await installCliPackage();
  chrome = await headlessShell();
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  running.forEach((child) => child.kill('SIGKILL'));
  await browser?.close();
  rmSync(consumer.folder, { recursive: true, force: true });
});

function copyOfPlugin(name: string, as = name): string {
  const target = join(consumer.folder, as);
  cpSync(join(fixtures, 'plugins', name), target, { recursive: true });
  rmSync(join(target, 'dist'), { recursive: true, force: true });
  return target;
}

function edit(file: string, search: string, replacement: string): void {
  const content = readFileSync(file, 'utf8');
  expect(content).toContain(search);
  writeFileSync(file, content.replace(search, replacement));
}

async function preview(directory: string) {
  const child = spawn(
    process.execPath,
    [join(consumer.cli, 'lib/main.js'), 'plugin', 'preview', directory, '--no-open'],
    { cwd: consumer.folder },
  );
  running.push(child);
  let output = '';
  const collect = (data: Buffer) => (output += data.toString('utf8'));
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  await expect.poll(() => output, { timeout: 20_000 }).toMatch(/Loaded .+ \(build 1\)/);

  const page = await browser.newPage({ locale: 'en-US' });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && pageErrors.push(message.text()));
  await page.goto(/Preview: (\S+)/.exec(output)![1]!);
  const stop = async () => {
    await page.close();
    child.kill('SIGINT');
  };
  return { page, output: () => output, stop };
}

const tab = (page: Page, name: string) => page.getByRole('tab', { name });

function screenshot(directory: string, ...options: string[]) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [join(consumer.cli, 'lib/main.js'), 'plugin', 'preview', directory, ...options],
    { cwd: consumer.folder, encoding: 'utf8', env: { ...process.env, CHROME_PATH: chrome }, timeout: 40_000 },
  );
  return { status, output: `${stdout}${stderr}` };
}

describe('lorewyrm plugin preview of the built package', () => {
  it('equips, adds, removes and undoes, and keeps what was played over a new build but not over a reload', async () => {
    const directory = copyOfPlugin('cinder-watch');
    const source = join(directory, 'src/system.ts');
    edit(
      source,
      '(hasHook ? 1 : 0),',
      "(hasHook ? 1 : 0) + (Object.values(character.play?.inventory ?? {}).some((item) => 'equipped' in item && item.equipped) ? 1 : 0),",
    );
    edit(
      source,
      'actions: [...tools.map(toolAction)',
      "inventory: { 'hatchet-1': { entry: 'cinder-watch:tool:hatchet', quantity: 1, equipped: false } },\n      actions: [...tools.map(toolAction)",
    );
    const { page, output, stop } = await preview(directory);
    const abilities = page.getByRole('region', { name: 'Abilities' });
    const equip = page.getByRole('switch', { name: 'Equip Roof hatchet' });
    const remove = page.getByRole('button', { name: 'Remove Rope' });

    await patient(abilities).toContainText(/Guard\s*12/);
    await tab(page, 'Kit').click();
    await equip.click();
    await patient(abilities).toContainText(/Guard\s*13/);

    await page.getByRole('button', { name: 'Add an item' }).click();
    await page.getByRole('combobox', { name: /type a name/ }).fill('Rope');
    await page.getByRole('option', { name: /Rope/ }).click();
    await remove.click();
    await patient(remove).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).click();
    await patient(remove).toBeVisible();

    edit(source, 'sparks: { max: 12', 'sparks: { max: 9');
    await patient(page.getByRole('group', { name: /Sparks: 9 of 9 left/ })).toBeVisible();
    await patient(equip).toBeChecked();
    await patient(remove).toBeVisible();
    await patient(tab(page, 'Kit')).toHaveAttribute('aria-selected', 'true');

    const working = readFileSync(source, 'utf8');
    writeFileSync(source, `${working}const = ;\n`);
    await patient(page.getByRole('alert')).toContainText('The plugin could not be built');
    await patient(equip).toBeChecked();
    expect(output()).toContain('Expected identifier but found "="');
    writeFileSync(source, working);
    await patient(page.getByRole('alert')).toHaveCount(0);

    await page.reload();
    await patient(equip).not.toBeChecked();
    await patient(remove).toHaveCount(0);
    await patient(abilities).toContainText(/Guard\s*12/);
    await stop();
  }, 60_000);

  it('takes damage, heals, sets and removes a condition and rolls', async () => {
    const warden = await preview(copyOfPlugin('tidewardens'));
    const vigor = warden.page.getByRole('status').filter({ hasText: 'Vigor' });
    const amount = warden.page.getByRole('spinbutton', { name: 'Amount' });
    await amount.fill('4');
    await warden.page.getByRole('button', { name: 'Damage', exact: true }).click();
    await patient(vigor).toContainText('6 of 10');
    await amount.fill('3');
    await warden.page.getByRole('button', { name: 'Heal', exact: true }).click();
    await patient(vigor).toContainText('9 of 10');

    const conditions = warden.page.getByRole('list', { name: 'Conditions' });
    await warden.page.getByRole('button', { name: 'Add a condition' }).click();
    await warden.page.getByRole('button', { name: 'Soaked', exact: true }).click();
    await patient(conditions.filter({ hasText: 'Soaked' })).toHaveCount(1);
    await warden.page.getByRole('button', { name: 'Soaked', exact: true }).click();
    await patient(conditions.filter({ hasText: 'Soaked' })).toHaveCount(0);
    await warden.stop();

    const samurai = await preview(copyOfPlugin('shadowrun-6'));
    await tab(samurai.page, 'Combat').click();
    await samurai.page.getByRole('button', { name: 'Roll Firearms' }).click();
    await patient(samurai.page.getByRole('group', { name: 'Firearms' })).toContainText(/\d hits?/);
    await samurai.stop();

    expect(pageErrors).toEqual([]);
  }, 60_000);

  it('writes a picture of every tab, width and language', () => {
    const widths = { narrow: 390, medium: 820, wide: 1440 };
    const everywhere = (...tabs: string[]) => ({ narrow: tabs, medium: tabs, wide: tabs });
    for (const { plugin, tabs } of [
      { plugin: 'mausritter', tabs: everywhere('') },
      { plugin: 'cinder-watch', tabs: everywhere('-deeds', '-kit', '-gifts') },
      {
        plugin: 'shadowrun-6',
        tabs: {
          narrow: ['-status', '-_start', '-combat'],
          medium: ['-status', '-_start', '-combat'],
          wide: ['-status', '-combat'],
        },
      },
    ]) {
      const pictures = join(consumer.folder, `pictures-${plugin}`);

      const { status, output } = screenshot(copyOfPlugin(plugin, `${plugin}-pictured`), '--screenshot', pictures);

      expect({ status, output }).toMatchObject({ status: 0 });
      const character = /^Character: .+ \((.+)\)$/m.exec(output)![1]!;
      const expected = Object.entries(tabs).flatMap(([width, parts]) =>
        parts.flatMap((part) => ['de', 'en'].map((locale) => `${character}${part}-${width}-${locale}.png`)),
      );
      expect(readdirSync(pictures).sort()).toEqual(expected.sort());
      for (const name of expected) {
        const picture = readFileSync(join(pictures, name));
        // The header of a PNG holds its width and height.
        expect(picture.readUInt32BE(16), name).toBe(widths[name.split('-').at(-2) as keyof typeof widths]);
        expect(picture.readUInt32BE(20), name).toBeGreaterThanOrEqual(900);
      }
    }
  }, 60_000);

  it('keeps the code of a plugin away from the network', () => {
    const directory = copyOfPlugin('mausritter', 'hostile');
    const hostile = readFileSync(join(fixtures, 'hostile/network-access.js'), 'utf8');
    writeFileSync(
      join(directory, 'src/system.ts'),
      `${hostile.replace('definePlugin({', 'const hostile = ({')}
export default {
  ...hostile,
  deriveStats() {
    const { network, codeFromText } = hostile.deriveStats();
    const reached = Object.entries({ ...network, ...codeFromText }).filter(([, state]) => state !== 'blocked');
    throw new Error(\`reached: \${reached.map(([name]) => name).join(' ')}.\`);
  },
};
`,
    );

    const { status, output } = screenshot(directory, '--screenshot', join(consumer.folder, 'hostile-pictures'));

    expect(output).toContain('The plugin failed in deriveStats: reached: .');
    expect(status).toBe(1);
  }, 60_000);
});
