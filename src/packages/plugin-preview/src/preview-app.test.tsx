import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PluginError, PluginErrorKind } from '@lorewyrm/shared/rule-engine';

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
  it('shows the character sheet of the plugin and plays it without storing anything', async () => {
    const stored = vi.spyOn(Storage.prototype, 'setItem');
    const user = userEvent.setup();
    const loaded = fixturePackage('dnd-2024');
    const lantern = { id: 'dnd-2024:item:fen-lantern', type: 'item', name: { en: 'Fen Lantern' } };
    const compendium = [...loaded.compendium, { originalLanguage: 'en', entries: [lantern] }];
    await renderPreview({ state: buildOf({ ...loaded, compendium }) });
    const full = value(await hitPoints());
    expect(screen.queryByRole('combobox', { name: 'Character' })).not.toBeInTheDocument();
    await ready();

    await takeDamage(user);
    await waitFor(async () => expect(value(await hitPoints())).toBe(full - 1));
    await user.click(screen.getByRole('button', { name: 'Reset the character' }));
    await waitFor(async () => expect(value(await hitPoints())).toBe(full));

    await user.click(screen.getByRole('tab', { name: 'Inventory' }));
    await user.click(screen.getByRole('button', { name: 'Add an item' }));
    await user.click(await screen.findByRole('option', { name: /Fen Lantern/ }));
    await user.click(await screen.findByRole('button', { name: 'Remove Fen Lantern' }));
    // Why: Radix lets clicks through to its toasts only one effect after the first one shows.
    await waitFor(() => user.click(screen.getByRole('button', { name: 'Undo' })));
    expect(await screen.findByRole('button', { name: 'Remove Fen Lantern' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Deutsch' }));
    await user.click(await screen.findByRole('button', { name: 'Heller Modus' }));

    expect(stored).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
  });

  it('keeps what was played, the tab and the language when the plugin is built again', async () => {
    const user = userEvent.setup();
    const loaded = fixturePackage('cinder-watch');
    const { send } = await renderPreview({ state: buildOf(loaded), search: '?language=de' });
    await user.click(await screen.findByRole('tab', { name: 'Ausrüstung' }));
    await waitFor(() => expect(previewReport()).toEqual({ kind: 'ready', tabs: ['deeds', 'kit'] }));
    expect(window.location.search).toContain('tab=kit');

    await send(buildOf({ ...loaded, revision: 2 }));

    expect(await screen.findByRole('tab', { name: 'Ausrüstung' })).toHaveAttribute('aria-selected', 'true');
    await ready();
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

    expect(spinner.closest('[style*="min-height"]')).toHaveStyle({ minHeight: '900px' });
    answer();
    await ready();
    expect(screen.getByRole('main').querySelector('[style*="min-height"]')).toBeNull();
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
