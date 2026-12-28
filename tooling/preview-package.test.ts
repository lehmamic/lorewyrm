import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { type Browser, chromium, expect as expectPage, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { CharacterDraft } from '@lorewyrm/plugin-api';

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

// Every kind of choice: entry cards, one and several picks, assignments, dice, a table, point buy, equipment and text.
const creation = `create
locked "Path" "Seer" "no new seers"
confirm "Path" "Warden"
select "Warden"
next
choose "Lantern colour" "Blue"
choose "Talents" "Climbing" "Whistling"
locked "Talents" "Bellringing" "silent watch"
confirm "Crafts" "Lockwork"
choose "Crafts" "Lockwork" "Map making"
locked "Crafts" "Herb lore"
shot lantern
next
assign "Gifts" "Wit"=2
confirm "Gifts" "Nerve"
assign "Gifts" "Nerve"=2 "Wit"=1
dice "Fate" 15 12 9
assign "Fate" "Grit"=15 "Luck"=12
dice "Omen" 1
see "Owl"
choose "Omen" "Moth"
assign "Drill" "Lamp"=2 "Ropework"=1
assign "Drill" "Lamp"=2 "Ropework"=2
next
choose "More equipment" "Rope" "Grapnel"
choose "More equipment" "Grapnel" "Hand lantern"
goto app.name
type "What is your character called?" "Brina Tallow"
locale de
see "Brina Tallow"
locale en
finish
see "Brina Tallow" "Level up"
`;

const promotion = `level-up
select "Lampwright"
next
choose "Veteran talents" "Rooftop run"
finish
gone "Level up"
start change
goto lantern
choose "Lantern colour" "Amber"
confirm "Talents" "Nightwalking"
choose "Talents" "Climbing" "Nightwalking"
finish
`;

// A bonus on the tiles of the scores and the suggestions of a calling.
const kite = `create
select "Rigger"
next
select "Cliff born"
next
choose "Method" "Fixed numbers"
assign "Fixed numbers" "Brawn"=11
click "Use suggestion for Rigger"
see "Score 12 = 11 + 1 Cliff born"
see "Not above 12"
assign "Upbringing" from "Cliff born" "Deftness"=2 "Grit"=1
see "Score 11 = 9 + 2 Cliff born"
shot tiles
next
click "Use suggestion for Rigger"
goto app.name
type "What is your character called?" "Kim Kite"
finish
see "Abilities"
`;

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

    await page.getByRole('textbox', { name: 'Name of your own item' }).fill('Rope');
    await page.getByRole('button', { name: 'Add your own item' }).click();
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

  it('plays a creation and a level-up with a script and writes the character', () => {
    const directory = copyOfPlugin('lantern-guild', 'lantern-played');
    // Why: as big as the bundle of a real rule system, a small one hides a connection that stays open.
    edit(
      join(directory, 'src/system.ts'),
      'const context = { character, host, open };',
      `if (step === '${'x'.repeat(5_000_000)}') {\n      throw new Error('never');\n    }\n    const context = { character, host, open };`,
    );
    const file = (name: string) => join(consumer.folder, name);
    writeFileSync(file('create.flow'), creation);
    writeFileSync(file('promotion.flow'), promotion);

    const created = screenshot(
      directory,
      ...['--flow', 'create.flow', '--output', 'brina.json'],
      ...['--screenshot', 'shots', '--width', 'narrow', '--locale', 'de'],
    );

    expect(created).toMatchObject({ status: 0 });
    expect(readdirSync(file('shots'))).toEqual(['lantern-narrow-de.png']);
    expect(readFileSync(file('shots/lantern-narrow-de.png')).readUInt32BE(16)).toBe(390);
    const character = JSON.parse(readFileSync(file('brina.json'), 'utf8')) as CharacterDraft;
    expect(character.level).toBe(1);
    expect(character.entries.map(({ id }) => id)).toEqual([
      'lantern-guild:path:warden',
      'lantern-guild:gear:grapnel',
      'lantern-guild:gear:hand-lantern',
    ]);
    expect(Object.values(character.choices)).toEqual(
      expect.arrayContaining([
        { options: ['blue'] },
        { options: ['climbing', 'whistling'] },
        { assign: { nerve: 2, wit: 1 } },
        { rolls: [15, 12, 9], assign: { grit: 15, luck: 12 } },
        { options: ['moth'] },
        { spend: { lamp: 2, rope: 2 } },
      ]),
    );

    const promoted = screenshot(
      directory,
      ...['--character', 'brina.json', '--flow', 'promotion.flow', '--output', 'promoted.json'],
    );

    expect(promoted).toMatchObject({ status: 0 });
    expect(JSON.parse(readFileSync(file('promoted.json'), 'utf8'))).toMatchObject({ level: 2 });
  }, 90_000);

  it('hands out a bonus on the tiles and takes over suggestions with a script', () => {
    const directory = copyOfPlugin('kite-yard', 'kite-played');
    writeFileSync(join(consumer.folder, 'kite.flow'), kite);

    const played = screenshot(
      directory,
      ...['--flow', 'kite.flow', '--output', 'kim.json', '--screenshot', 'tiles'],
      ...['--width', 'narrow', '--width', 'medium', '--width', 'wide', '--locale', 'en', '--locale', 'de'],
    );

    expect(played, played.output).toMatchObject({ status: 0 });
    expect(readdirSync(join(consumer.folder, 'tiles'))).toHaveLength(6);
    const character = JSON.parse(readFileSync(join(consumer.folder, 'kim.json'), 'utf8')) as CharacterDraft;
    expect(Object.values(character.choices)).toEqual(
      expect.arrayContaining([{ assign: { grit: 1, deft: 2 } }, { options: ['knots'] }]),
    );
  }, 90_000);

  it('fails a script that leaves a question open, and writes no character', () => {
    const directory = copyOfPlugin('lantern-guild', 'lantern-asking');
    writeFileSync(join(consumer.folder, 'asking.flow'), 'create\nclick "Warden"\n');

    const { status, output } = screenshot(directory, '--flow', 'asking.flow', '--output', 'asked.json');

    expect(status, output).toBe(1);
    expect(output).toContain('The script ends while the dialog');
    expect(existsSync(join(consumer.folder, 'asked.json'))).toBe(false);
  }, 60_000);

  it('ends a script that cannot go on with the line, the step, the reason and a picture', () => {
    const directory = copyOfPlugin('lantern-guild', 'lantern-failing');
    const failing = copyOfPlugin('lantern-guild', 'lantern-throwing');
    edit(
      join(failing, 'src/system.ts'),
      'const context = { character, host, open };',
      "if (step === 'training') {\n      throw new Error('the lamp went out');\n    }\n    const context = { character, host, open };",
    );
    const start = 'create\nconfirm "Path" "Warden"\nselect "Warden"\nnext\n';
    const cases = [
      { plugin: directory, line: 'choose "Lantern colour" "Pink"', step: 'lantern', reason: 'has no option "Pink"' },
      {
        plugin: directory,
        line: 'choose "Lantern colour" "Violet"',
        step: 'lantern',
        reason: 'reserved for the guild master',
      },
      { plugin: failing, line: 'next', step: 'training', reason: 'the lamp went out' },
    ];

    for (const [index, { plugin, line, step, reason }] of cases.entries()) {
      const flow = `broken-${index}.flow`;
      writeFileSync(join(consumer.folder, flow), `${start}${line}\n`);
      const pictures = join(consumer.folder, `broken-${index}`);

      const { status, output } = screenshot(plugin, '--flow', flow, '--output', 'none.json', '--screenshot', pictures);

      expect(status, output).toBe(1);
      expect(output).toContain(`${flow}:5: ${line}\n  Step ${step} of create\n`);
      expect(output).toContain(reason);
      expect(output).toContain(join(pictures, `broken-${index}-failed.png`));
      expect(readdirSync(pictures)).toEqual([`broken-${index}-failed.png`]);
      expect(existsSync(join(consumer.folder, 'none.json'))).toBe(false);
    }
  }, 90_000);
});
