import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { type CharacterDraft, type DerivedStats, pluginKey } from '@lorewyrm/plugin-api';
import { PluginError, PluginErrorKind } from '@lorewyrm/shared/rule-engine';

import type { PreviewCharacter } from './protocol';
import {
  buildOf,
  character,
  fixturePackage,
  nodePluginHost,
  previewReport,
  renderPreview,
} from './test/preview-harness';

const hitPoints = () => screen.findByRole('progressbar', { name: /Hit Points/ });
const value = (bar: HTMLElement) => Number(bar.getAttribute('aria-valuenow'));
const ready = () => waitFor(() => expect(previewReport()).toMatchObject({ kind: 'ready' }));

async function takeDamage(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole('spinbutton', { name: 'Amount' }), '1');
  await user.tab();
  await user.click(screen.getByRole('button', { name: 'Damage' }));
}

function twoMice() {
  const loaded = fixturePackage('mausritter');
  const { draft } = loaded.characters[0]!;
  return { ...loaded, characters: [character('first', draft), character('second', draft)] };
}

describe('the preview page', () => {
  it('shows placeholders for the parts of the app in the head of the sheet', async () => {
    const loaded = fixturePackage('mausritter');
    const { pack } = loaded.bundle;
    const sheet = { ...pack.sheet!, header: {} };
    await renderPreview({ state: buildOf({ ...loaded, bundle: { ...loaded.bundle, pack: { ...pack, sheet } } }) });
    await ready();

    expect(screen.getByText('Character name')).toBeInTheDocument();
    expect(screen.getByText('Player')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actions' })).toBeDisabled();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  describe('stores nothing', () => {
    async function renderDnd(compendium: ReturnType<typeof fixturePackage>['compendium'] = []) {
      const stored = vi.spyOn(Storage.prototype, 'setItem');
      const user = userEvent.setup();
      const loaded = fixturePackage('dnd-2024');
      await renderPreview({ state: buildOf({ ...loaded, compendium: [...loaded.compendium, ...compendium] }) });
      await ready();
      const expectNothingStored = () => {
        expect(stored).not.toHaveBeenCalled();
        expect(document.cookie).toBe('');
      };
      return { user, expectNothingStored };
    }

    it('when it shows the character sheet, takes damage and resets the character', async () => {
      const { user, expectNothingStored } = await renderDnd();
      const full = value(await hitPoints());
      expect(screen.queryByRole('combobox', { name: 'Character' })).not.toBeInTheDocument();

      await takeDamage(user);
      await waitFor(async () => expect(value(await hitPoints())).toBe(full - 1));
      await user.click(screen.getByRole('button', { name: 'Reset the character' }));
      await waitFor(async () => expect(value(await hitPoints())).toBe(full));

      expectNothingStored();
    });

    it('when an item is added, removed and brought back', async () => {
      const lantern = { id: 'dnd-2024:item:fen-lantern', type: 'item', name: { en: 'Fen Lantern' } };
      const { user, expectNothingStored } = await renderDnd([{ originalLanguage: 'en', entries: [lantern] }]);

      await user.click(screen.getByRole('tab', { name: 'Inventory' }));
      await user.click(screen.getByRole('button', { name: 'Add an item' }));
      await user.keyboard('Fen Lantern');
      await user.click(await screen.findByRole('option', { name: /Fen Lantern/ }));
      expect(screen.queryByRole('button', { name: 'Fen Lantern' })).not.toBeInTheDocument();
      await user.click(await screen.findByRole('button', { name: 'Remove Fen Lantern' }));
      // Why: Radix lets clicks through to its toasts only one effect after the first one shows.
      await waitFor(() => user.click(screen.getByRole('button', { name: 'Undo' })));
      expect(await screen.findByRole('button', { name: 'Remove Fen Lantern' })).toBeInTheDocument();

      expectNothingStored();
    });

    it('when the language and the mode change', async () => {
      const { user, expectNothingStored } = await renderDnd();

      await user.click(screen.getByRole('radio', { name: 'Deutsch' }));
      await user.click(await screen.findByRole('button', { name: 'Heller Modus' }));

      expectNothingStored();
    });
  });

  it('names a use as the first content pack names it, and a name of the plugin wins', async () => {
    const user = userEvent.setup();
    const loaded = fixturePackage('dnd-2024');
    const { secondWind: _, ...values } = loaded.bundle.pack.values!;
    const pack = { ...loaded.bundle.pack, values };
    const names = (en: string, de: string) => ({
      originalLanguage: 'en',
      entries: [],
      values: { secondWind: { label: { en, de } } },
    });
    const compendium = [...loaded.compendium, names('Harbor Breath', 'Hafenatem'), names('Other', 'Anderes')];
    await renderPreview({ state: buildOf({ ...loaded, bundle: { ...loaded.bundle, pack }, compendium }) });
    await ready();

    expect(await screen.findByRole('checkbox', { name: 'Harbor Breath: use 1' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Deutsch' }));
    expect(await screen.findByRole('checkbox', { name: 'Hafenatem: Anwendung 1' })).toBeInTheDocument();
  });

  it('keeps what was played, the tab and the language when the plugin is built again', async () => {
    const user = userEvent.setup();
    const loaded = fixturePackage('cinder-watch');
    const { send } = await renderPreview({ state: buildOf(loaded), search: '?language=de' });
    await user.click(await screen.findByRole('tab', { name: 'Ausrüstung' }));
    await waitFor(() =>
      expect(previewReport()).toEqual({
        kind: 'ready',
        tabs: ['deeds', 'kit', 'gifts'],
        workflow: null,
        controls: expect.any(Object) as unknown,
      }),
    );
    expect(window.location.search).toContain('tab=kit');

    await send(buildOf({ ...loaded, revision: 2 }));

    expect(await screen.findByRole('tab', { name: 'Ausrüstung' })).toHaveAttribute('aria-selected', 'true');
    await ready();
  });

  it.each([
    [390, '', ['status', '_start', 'combat'], 'Status'],
    [390, '&tab=_start', ['status', '_start', 'combat'], 'Attributes'],
    [1440, '', ['status', 'combat'], 'Status'],
    [1440, '&tab=_start', ['status', 'combat'], 'Status'],
  ])('reports the tabs of a sheet %s pixels wide, asked for "%s"', async (width, tab, tabs, open) => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, width, 0));
    await renderPreview({ state: buildOf(fixturePackage('shadowrun-6')), search: `?language=en${tab}` });

    await waitFor(() =>
      expect(previewReport()).toEqual({ kind: 'ready', tabs, workflow: null, controls: expect.any(Object) as unknown }),
    );
    expect(screen.getByRole('tab', { name: open })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps the damage taken over a new build', async () => {
    const user = userEvent.setup();
    const loaded = fixturePackage('dnd-2024');
    const { send } = await renderPreview({ state: buildOf(loaded) });
    const full = value(await hitPoints());
    await takeDamage(user);

    await send(buildOf({ ...loaded, revision: 2 }));

    await waitFor(async () => expect(value(await hitPoints())).toBe(full - 1));
  });

  it('keeps the height of the page until the sheet of a new build is shown, so that it does not jump', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(900);
    let held = Promise.resolve();
    let answer = () => {};
    const working = nodePluginHost();
    const loaded = fixturePackage('mausritter');
    const { send } = await renderPreview({
      state: buildOf(loaded),
      host: {
        load: working.load,
        describeRolls: working.describeRolls,
        deriveStats: async (pluginId, draft, options) => {
          await held;
          return working.deriveStats(pluginId, draft, options);
        },
      },
    });
    await ready();
    held = new Promise<void>((resolve) => (answer = resolve));

    await send(buildOf({ ...loaded, revision: 2 }));
    const spinner = await screen.findByRole('status', { name: 'Loading the character sheet' });

    const place = spinner.closest<HTMLElement>('[style*="min-height"]')!;
    expect(place).toHaveStyle({ minHeight: '900px' });
    answer();
    await ready();
    expect(place.style.minHeight).toBe('');
  });

  it('offers a choice of characters and keeps it in the address', async () => {
    const user = userEvent.setup();
    await renderPreview({ state: buildOf(twoMice()) });
    const choice = await screen.findByRole('combobox', { name: 'Character' });
    expect(choice).toHaveTextContent('Character first');

    await user.click(choice);
    await user.click(await screen.findByRole('option', { name: 'Character second' }));

    expect(window.location.search).toContain('character=second');
    expect(choice).toHaveTextContent('Character second');
    await ready();
  });

  it('shows a failed build above the last good sheet until the next good build', async () => {
    const loaded = fixturePackage('dnd-2024');
    const { send } = await renderPreview({ state: buildOf(loaded) });
    await hitPoints();

    await send({ build: { kind: 'failed', message: 'src/main.ts: unexpected token' }, loaded });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The plugin could not be built');
    expect(alert).toHaveTextContent('src/main.ts: unexpected token');
    expect(await hitPoints()).toBeInTheDocument();
    await ready();

    await send(buildOf({ ...loaded, revision: 2 }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('reports a failed build without a sheet', async () => {
    await renderPreview({ state: { build: { kind: 'failed', message: 'no manifest' }, loaded: null } });

    expect(await screen.findByRole('alert')).toHaveTextContent('no manifest');
    expect(previewReport()).toEqual({ kind: 'failed', message: 'no manifest' });
  });

  it('shows and sends an error of the plugin once, until the next build', async () => {
    const loaded = fixturePackage('mausritter');
    let isBroken = true;
    const working = nodePluginHost();
    const { send, problems } = await renderPreview({
      state: buildOf(loaded),
      host: {
        load: working.load,
        describeRolls: working.describeRolls,
        deriveStats: (pluginId, draft, options) =>
          isBroken
            ? Promise.reject(new PluginError(PluginErrorKind.Timeout, pluginId, 'deriveStats', 'too slow'))
            : working.deriveStats(pluginId, draft, options),
      },
    });

    const title = await screen.findByText('The plugin failed in deriveStats');
    expect(title.closest('[role=alert]')).toHaveTextContent('too slow');
    expect(problems).toEqual([{ revision: 1, operation: 'deriveStats', detail: 'too slow' }]);
    expect(previewReport()).toEqual({ kind: 'failed', message: 'The plugin failed in deriveStats: too slow' });

    isBroken = false;
    await send(buildOf({ ...loaded, revision: 2 }));

    await waitFor(() => expect(screen.queryByText('The plugin failed in deriveStats')).not.toBeInTheDocument());
    await ready();
  });

  it('reports a plugin that cannot be loaded', async () => {
    const { problems } = await renderPreview({
      state: buildOf(fixturePackage('mausritter')),
      host: { load: () => Promise.reject(new Error('syntax error')) },
    });

    expect(await screen.findByText('The plugin failed in load')).toBeInTheDocument();
    expect(problems).toEqual([{ revision: 1, operation: 'load', detail: 'syntax error' }]);
    expect(previewReport()).toMatchObject({ kind: 'failed' });
  });

  it('is not ready while a call of the plugin is open', async () => {
    let answer = () => {};
    const working = nodePluginHost();
    const held = new Promise<void>((resolve) => (answer = resolve));
    await renderPreview({
      state: buildOf(fixturePackage('mausritter')),
      host: {
        load: working.load,
        describeRolls: working.describeRolls,
        deriveStats: async (pluginId, draft, options) => {
          await held;
          return working.deriveStats(pluginId, draft, options);
        },
      },
    });
    await screen.findByRole('status', { name: 'Loading the character sheet' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(previewReport()).toEqual({ kind: 'loading' });

    answer();

    await ready();
  });

  it('migrates a snapshot of an older version before it shows it', async () => {
    const loaded = fixturePackage('mausritter');
    const { draft } = loaded.characters[0]!;
    const migrate = vi.fn(() => Promise.resolve({ ...draft, values: { ...draft.values, pips: 42 } }));
    await renderPreview({
      state: buildOf({ ...loaded, characters: [character('old', draft, '0.5.0')] }),
      host: { migrate },
    });

    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(migrate).toHaveBeenCalledWith(
      expect.any(String),
      { character: draft, fromVersion: '0.5.0' },
      expect.anything(),
    );
    await ready();
  });

  it('reports a sheet that cannot be drawn and shows the next good build', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const loaded = fixturePackage('mausritter');
    const working = nodePluginHost();
    const malformed = { values: {}, entries: {} } as unknown as DerivedStats;
    let isBroken = true;
    const { send, problems } = await renderPreview({
      state: buildOf(loaded),
      host: {
        load: working.load,
        describeRolls: working.describeRolls,
        deriveStats: (pluginId, draft, options) =>
          isBroken ? Promise.resolve(malformed) : working.deriveStats(pluginId, draft, options),
      },
    });

    expect(await screen.findByText('The plugin failed in sheet')).toBeInTheDocument();
    expect(problems).toEqual([
      { revision: 1, operation: 'sheet', detail: expect.stringContaining('is not a function') },
    ]);
    expect(previewReport()).toMatchObject({ kind: 'failed' });

    isBroken = false;
    await send(buildOf({ ...loaded, revision: 2 }));

    await ready();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  describe('with a character that every build migrates', () => {
    async function renderMigrating(migrateAgain: (draft: CharacterDraft) => Promise<CharacterDraft>) {
      const loaded = fixturePackage('mausritter');
      const { draft } = loaded.characters[0]!;
      const withPips = (pips: number) => ({ ...draft, values: { ...draft.values, pips } });
      const first = { ...loaded, characters: [character('old', draft, '0.5.0')] };
      const { bundle } = loaded;
      const second = {
        ...first,
        revision: 2,
        bundle: { ...bundle, manifest: { ...bundle.manifest, version: '9.0.0' } },
      };
      const isSecond = (pluginId: string) => pluginId === pluginKey(second.bundle.manifest);
      const working = nodePluginHost();
      const view = await renderPreview({
        state: buildOf(first),
        host: {
          load: working.load,
          describeRolls: working.describeRolls,
          migrate: (pluginId) => (isSecond(pluginId) ? migrateAgain(withPips(43)) : Promise.resolve(withPips(42))),
          deriveStats: (pluginId, shown, options) =>
            isSecond(pluginId) && shown.values['pips'] !== 43
              ? Promise.reject(new Error('draft of another build'))
              : working.deriveStats(pluginId, shown, options),
        },
      });
      expect(await screen.findByText('42')).toBeInTheDocument();
      await ready();
      await view.send(buildOf(second));
      return view;
    }

    it('shows the last build until the draft of the new one is migrated', async () => {
      let answer = () => {};
      const held = new Promise<void>((resolve) => (answer = resolve));
      const { problems } = await renderMigrating((draft) => held.then(() => draft));
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(problems).toEqual([]);
      expect(screen.getByText('42')).toBeInTheDocument();
      expect(previewReport()).toEqual({ kind: 'loading' });

      answer();

      expect(await screen.findByText('43')).toBeInTheDocument();
      await ready();
      expect(problems).toEqual([]);
    });

    it('keeps the last sheet below the error when the new build cannot migrate', async () => {
      const { problems } = await renderMigrating(() => Promise.reject(new Error('no such version')));

      expect(await screen.findByText('The plugin failed in migrate')).toBeInTheDocument();
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(screen.getByText('The plugin failed in migrate')).toBeInTheDocument();
      expect(screen.getByText('42')).toBeInTheDocument();
      expect(problems).toEqual([{ revision: 2, operation: 'migrate', detail: 'no such version' }]);
    });
  });

  describe('with a character that only the new build migrates', () => {
    async function renderDamaged(migrate: (draft: CharacterDraft) => Promise<CharacterDraft>) {
      const user = userEvent.setup();
      const loaded = fixturePackage('dnd-2024');
      const { id, draft } = loaded.characters[0]!;
      const { send } = await renderPreview({ state: buildOf(loaded), host: { migrate: () => migrate(draft) } });
      const damaged = value(await hitPoints()) - 1;
      await takeDamage(user);
      await waitFor(async () => expect(value(await hitPoints())).toBe(damaged));
      await ready();
      await send(buildOf({ ...loaded, revision: 2, characters: [character(id, draft, '0.0.1')] }));
      return { damaged };
    }

    it('keeps the sheet and what was played while the new build migrates', async () => {
      let answer = () => {};
      const held = new Promise<void>((resolve) => (answer = resolve));
      const { damaged } = await renderDamaged((draft) => held.then(() => draft));

      expect(value(screen.getByRole('progressbar', { name: /Hit Points/ }))).toBe(damaged);
      expect(previewReport()).toEqual({ kind: 'loading' });

      answer();

      await ready();
      expect(value(await hitPoints())).toBe(damaged);
    });

    it('keeps the sheet below the error when the new build cannot migrate', async () => {
      const { damaged } = await renderDamaged(() => Promise.reject(new Error('no such version')));

      expect(await screen.findByText('The plugin failed in migrate')).toBeInTheDocument();
      expect(value(screen.getByRole('progressbar', { name: /Hit Points/ }))).toBe(damaged);
    });
  });

  it('shows an error only above the character that has it', async () => {
    const user = userEvent.setup();
    const loaded = twoMice();
    const [first, second] = loaded.characters as [PreviewCharacter, PreviewCharacter];
    const broken = { ...first, draft: { ...first.draft, level: 2 } };
    const working = nodePluginHost();
    const { problems } = await renderPreview({
      state: buildOf({ ...loaded, characters: [broken, second] }),
      host: {
        load: working.load,
        describeRolls: working.describeRolls,
        deriveStats: (pluginId, draft, options) =>
          draft.level === 2
            ? Promise.reject(new Error('no such level'))
            : working.deriveStats(pluginId, draft, options),
      },
    });
    const choose = async (name: string) => {
      await user.click(screen.getByRole('combobox', { name: 'Character' }));
      await user.click(await screen.findByRole('option', { name }));
    };
    await screen.findByText('The plugin failed in deriveStats');

    await choose('Character second');
    await ready();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await choose('Character first');
    expect(await screen.findByText('The plugin failed in deriveStats')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset the character' }));
    await waitFor(() => expect(problems).toHaveLength(3));
    expect(screen.getByText('The plugin failed in deriveStats')).toBeInTheDocument();
  });

  it('drops an error of what was played after a reset', async () => {
    const user = userEvent.setup();
    const working = nodePluginHost();
    await renderPreview({
      state: buildOf(fixturePackage('dnd-2024')),
      host: {
        load: working.load,
        describeRolls: working.describeRolls,
        deriveStats: (pluginId, draft, options) =>
          draft.play?.used
            ? Promise.reject(new Error('cannot be hurt'))
            : working.deriveStats(pluginId, draft, options),
      },
    });
    await hitPoints();
    await takeDamage(user);
    await screen.findByText('The plugin failed in deriveStats');

    await user.click(screen.getByRole('button', { name: 'Reset the character' }));

    await ready();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('names --character when the plugin has no example', async () => {
    await renderPreview({ state: buildOf(fixturePackage('mausritter', { characters: [] })) });

    expect(await screen.findByText('Start the preview with --character <file> to show one.')).toBeInTheDocument();
    expect(previewReport()).toMatchObject({ kind: 'failed', message: expect.stringContaining('--character') });
  });

  it('draws nothing but the sheet for a picture', async () => {
    await renderPreview({ state: buildOf(twoMice()), search: '?language=de&picture=1&character=second' });
    await ready();

    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Charakter' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByRole('heading', { name: 'Attribute' })).toBeInTheDocument();
  });

  it('takes no other character for a picture of an unknown one', async () => {
    await renderPreview({ state: buildOf(twoMice()), search: '?language=en&picture=1&character=third' });

    expect(await screen.findByText('There is no character third')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Attributes' })).not.toBeInTheDocument();
    expect(previewReport()).toEqual({ kind: 'failed', message: 'There is no character third.' });
  });

  it('says when it lost the command', async () => {
    const { disconnect } = await renderPreview({ state: buildOf(fixturePackage('mausritter')) });
    await ready();

    await disconnect();

    expect(await screen.findByRole('alert')).toHaveTextContent('lost its connection');
  });
});
