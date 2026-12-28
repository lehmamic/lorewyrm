import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CharacterDraft } from '@lorewyrm/plugin-api';
import type { PluginHost } from '@lorewyrm/shared/rule-engine';

import {
  buildOf,
  character,
  fixturePackage,
  nodePluginHost,
  previewReport,
  renderPreview,
} from './test/preview-harness';

type User = ReturnType<typeof userEvent.setup>;

const rigger = 'kite-yard:calling:rigger';
const cliff = 'kite-yard:origin:cliff';

function draft(...entries: string[]): CharacterDraft {
  return { systemId: 'kite-yard', level: 1, values: {}, choices: {}, entries: entries.map((id) => ({ id })) };
}

async function openValues(start: CharacterDraft, method: string, host: Partial<PluginHost> = {}) {
  const user = userEvent.setup();
  await renderPreview({
    state: buildOf(fixturePackage('kite-yard', { characters: [character('first', start)] })),
    search: '?language=en&character=first&workflow=change&step=values',
    host,
  });
  await waitFor(() => expect(previewReport()).toMatchObject({ kind: 'ready', workflow: { step: 'values' } }));
  await user.click(await screen.findByRole('radio', { name: method }));
  return user;
}

const tile = (name: string) => within(screen.getByRole('group', { name }));

const bonusButton = (name: string) => screen.getByRole('button', { name });

async function handOut(user: User, target: string, number: string) {
  await user.click(tile(target).getByRole('combobox', { name: target }));
  await user.click(await screen.findByRole('option', { name: number }));
}

function rollOnEveryDie(face: number) {
  vi.spyOn(crypto, 'getRandomValues').mockImplementation((buffer) => {
    (buffer as Uint32Array).fill(face - 1);
    return buffer;
  });
}

afterEach(() => vi.restoreAllMocks());

describe('the values of the kite yard', () => {
  it('shows base, bonus of the origin and total on one tile, and hands the bonus out there', async () => {
    const user = await openValues(draft(rigger, cliff), 'Fixed numbers');

    await handOut(user, 'Brawn', '11');
    await handOut(user, 'Grit', '10');
    expect(tile('Grit').getByText('Important for Rigger')).toBeInTheDocument();
    expect(tile('Wits').queryByText(/Important/)).not.toBeInTheDocument();
    expect(tile('Wits').queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Still to hand out: +2, +1')).toBeInTheDocument();

    await user.click(bonusButton('+2 Grit from Cliff born'));
    expect(await tile('Grit').findByText('Score 12 = 10 + 2 Cliff born')).toBeInTheDocument();
    expect(tile('Grit').getByText('+2', { selector: 'p' })).toHaveTextContent('Modifier +2');
    expect(bonusButton('+2 Grit from Cliff born')).toHaveAttribute('aria-pressed', 'true');

    // 11 takes no +2, the maximum is 12.
    expect(bonusButton('+2 Brawn from Cliff born')).toHaveAttribute('aria-disabled', 'true');
    expect(bonusButton('+2 Brawn from Cliff born')).toHaveAccessibleDescription('Not above 12');
    await user.click(bonusButton('+2 Brawn from Cliff born'));
    expect(bonusButton('+2 Grit from Cliff born')).toHaveAttribute('aria-pressed', 'true');

    await user.click(bonusButton('+1 Deftness from Cliff born'));
    await user.click(bonusButton('+2 Deftness from Cliff born'));
    expect(bonusButton('+2 Deftness from Cliff born')).toHaveAttribute('aria-pressed', 'true');
    expect(bonusButton('+1 Grit from Cliff born')).toHaveAttribute('aria-pressed', 'true');

    await user.click(bonusButton('+2 Deftness from Cliff born'));
    expect(bonusButton('+2 Deftness from Cliff born')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Still to hand out: +2')).toBeInTheDocument();
  });

  it('counts the open bonus on the tiles for its step', async () => {
    const user = await openValues(draft(rigger, cliff), 'Fixed numbers');

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(await screen.findByRole('button', { name: /Values.*2 open/ }));
    await user.click(await screen.findByRole('radio', { name: '+1 / +1 / +1' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('button', { name: /Values.*1 open/ })).toBeInTheDocument();
  });

  it('hands out equal numbers on as many targets at once', async () => {
    const user = await openValues(draft(rigger, cliff), 'Fixed numbers');

    await user.click(screen.getByRole('radio', { name: '+1 / +1 / +1' }));

    for (const name of ['Brawn', 'Deftness', 'Grit']) {
      expect(bonusButton(`+1 ${name} from Cliff born`)).toHaveAttribute('aria-pressed', 'true');
    }
    expect(screen.getByText('All handed out')).toBeInTheDocument();
  });

  it('takes over the suggestion of the calling, which can be changed afterwards', async () => {
    const user = await openValues(draft(rigger, cliff), 'Fixed numbers');

    await user.click(await screen.findByRole('button', { name: 'Use suggestion for Rigger' }));

    expect(await tile('Brawn').findByText('Score 12 = 11 + 1 Cliff born')).toBeInTheDocument();
    expect(tile('Grit').getByText('Score 12 = 10 + 2 Cliff born')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Use suggestion/ })).not.toBeInTheDocument();

    await user.click(bonusButton('+2 Grit from Cliff born'));
    expect(await tile('Grit').findByText('Score 10')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Use suggestion for Rigger' })).toBeInTheDocument();
  });

  it('suggests points and writes the values they reach', async () => {
    const user = await openValues(draft(rigger, cliff), 'Points');

    await user.click(await screen.findByRole('button', { name: 'Use suggestion for Rigger' }));

    expect(await screen.findByText('0 of 18 points left')).toBeInTheDocument();
    expect(tile('Brawn').getByRole('spinbutton', { name: 'Brawn' })).toHaveValue('11');
    expect(tile('Brawn').getByText('Score 12 = 11 + 1 Cliff born')).toBeInTheDocument();
  });

  it('shows the tiles before the dice are rolled and never replaces them by a suggestion', async () => {
    // Low enough for both bonuses, a number close to the maximum would take one back.
    rollOnEveryDie(3);
    const user = await openValues(draft(rigger, cliff), 'Dice');

    // No suggestion for the dice before the roll, so the mark has no calling to name.
    expect(tile('Brawn').getByText('Important')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Use suggestion for Rigger' }));
    expect(tile('Grit').getByText('+2 Cliff born')).toBeInTheDocument();
    expect(tile('Brawn').queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Use suggestion/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Roll 2d6' }));
    await user.click(await screen.findByRole('button', { name: 'Use suggestion for Rigger' }));

    expect(screen.queryByRole('button', { name: /^Use suggestion/ })).not.toBeInTheDocument();
    expect(tile('Brawn').getByRole('combobox', { name: 'Brawn' })).not.toHaveTextContent('Not assigned');
  });

  it('offers no suggestion and no mark where the calling has none', async () => {
    await openValues(draft('kite-yard:calling:drifter', cliff), 'Fixed numbers');

    expect(await screen.findByRole('group', { name: 'Brawn' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Use suggestion/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Important/)).not.toBeInTheDocument();
  });

  it('marks the suggested card of a pick', async () => {
    const user = userEvent.setup();
    await renderPreview({
      state: buildOf(fixturePackage('kite-yard', { characters: [character('first', draft(rigger, cliff))] })),
      search: '?language=en&character=first&workflow=change&step=trade',
    });

    const knots = await screen.findByRole('radio', { name: 'Knots' });
    await waitFor(() => expect(knots).toHaveAccessibleDescription('Important for Rigger'));
    await user.click(screen.getByRole('button', { name: 'Use suggestion for Rigger' }));

    expect(screen.getByRole('radio', { name: 'Knots' })).toBeChecked();
    expect(screen.queryByRole('button', { name: /^Use suggestion/ })).not.toBeInTheDocument();
  });

  it('links to the step of the origin while none is chosen, and its card leads back', async () => {
    const user = await openValues(draft(rigger), 'Fixed numbers');

    expect(screen.getByText('A bonus for these values comes with your choice in the step Origin.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Go to Origin' }));

    await waitFor(() => expect(previewReport()).toMatchObject({ workflow: { step: 'origin' } }));
    await user.click(await screen.findByRole('radio', { name: 'Cliff born' }));
    await user.click(await screen.findByRole('button', { name: /^Step “Values”/ }));

    expect(await screen.findByRole('button', { name: '+2 Grit from Cliff born' })).toBeInTheDocument();
    expect(screen.queryByText(/^A bonus for these values/)).not.toBeInTheDocument();
  });

  it('keeps the shown distribution when a number of the suggestion is taken back', async () => {
    const user = await openValues(draft(rigger, cliff), 'Fixed numbers');

    await user.click(screen.getByRole('radio', { name: '+1 / +1 / +1' }));
    await user.click(await screen.findByRole('button', { name: 'Use suggestion for Rigger' }));
    await user.click(bonusButton('+2 Grit from Cliff born'));

    expect(screen.getByRole('radio', { name: '+2 / +1' })).toBeChecked();
    expect(bonusButton('+2 Grit from Cliff born')).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps the form of the tile and its buttons while the sheet is computed', async () => {
    const host = nodePluginHost();
    let sheet: Promise<unknown> = Promise.resolve();
    const user = await openValues(draft(rigger, cliff), 'Fixed numbers', {
      deriveStats: async (...input) => {
        await sheet;
        return host.deriveStats(...input);
      },
    });
    await handOut(user, 'Grit', '10');
    await user.click(bonusButton('+2 Grit from Cliff born'));
    await tile('Grit').findByText('Score 12 = 10 + 2 Cliff born');

    let release = () => {};
    sheet = new Promise<void>((resolve) => (release = resolve));
    await user.click(bonusButton('+2 Grit from Cliff born'));
    expect(tile('Grit').getByText('Score 12 = 10 + 2 Cliff born')).toBeInTheDocument();
    expect(tile('Grit').queryByText('Not above 12')).not.toBeInTheDocument();
    await user.click(bonusButton('+2 Grit from Cliff born'));
    expect(bonusButton('+2 Grit from Cliff born')).toHaveAttribute('aria-pressed', 'true');
    await user.click(bonusButton('+2 Grit from Cliff born'));

    release();
    expect(await tile('Grit').findByText('Score 10')).toBeInTheDocument();
  });

  it('takes a bonus back that a new number would push past the maximum', async () => {
    const user = await openValues(draft(rigger, cliff), 'Fixed numbers');

    await user.click(bonusButton('+2 Brawn from Cliff born'));
    await user.click(bonusButton('+1 Grit from Cliff born'));
    await handOut(user, 'Brawn', '11');

    expect(bonusButton('+2 Brawn from Cliff born')).toHaveAttribute('aria-pressed', 'false');
    expect(bonusButton('+1 Grit from Cliff born')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Still to hand out: +2')).toBeInTheDocument();
    expect(await tile('Brawn').findByText('Score 11')).toBeInTheDocument();
  });

  it('takes a bonus back when points push its value past the maximum', async () => {
    const user = await openValues(draft(rigger, cliff), 'Points');

    await user.click(bonusButton('+2 Brawn from Cliff born'));
    const raise = tile('Brawn').getByRole('button', { name: 'Increase Brawn' });
    for (let value = 6; value < 10; value += 1) {
      await user.click(raise);
    }
    expect(bonusButton('+2 Brawn from Cliff born')).toHaveAttribute('aria-pressed', 'true');

    await user.click(raise);
    expect(bonusButton('+2 Brawn from Cliff born')).toHaveAttribute('aria-pressed', 'false');
    expect(await tile('Brawn').findByText('Score 11')).toBeInTheDocument();
  });

  it('asks once for everything a distribution hands out at once', async () => {
    const host = nodePluginHost();
    const user = await openValues(draft(rigger, cliff), 'Fixed numbers', {
      options: async (...input) => {
        const offered = await host.options(...input);
        const confirms = { brawn: { confirm: { title: 'Lift?' } }, grit: { confirm: { title: 'Endure?' } } };
        return { ...offered, states: { ...offered.states, [`${cliff}#gift`]: { options: confirms } } };
      },
    });

    await user.click(screen.getByRole('radio', { name: '+1 / +1 / +1' }));
    expect(await screen.findByRole('alertdialog', { name: 'Lift?' })).toHaveAccessibleDescription('Endure?');
    await user.click(screen.getByRole('button', { name: 'Choose' }));

    expect(screen.getByText('All handed out')).toBeInTheDocument();
  });
});
