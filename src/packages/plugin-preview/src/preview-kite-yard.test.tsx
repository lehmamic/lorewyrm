import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { buildOf, character, fixturePackage, previewReport, renderPreview } from './test/preview-harness';

type User = ReturnType<typeof userEvent.setup>;

const rigger = 'kite-yard:calling:rigger';
const cliff = 'kite-yard:origin:cliff';

function draft(...entries: string[]): CharacterDraft {
  return { systemId: 'kite-yard', level: 1, values: {}, choices: {}, entries: entries.map((id) => ({ id })) };
}

async function openValues(start: CharacterDraft, method: string) {
  const user = userEvent.setup();
  await renderPreview({
    state: buildOf(fixturePackage('kite-yard', { characters: [character('first', start)] })),
    search: '?language=en&character=first&workflow=change&step=values',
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
    expect(tile('Grit').getByText('Score 10')).toBeInTheDocument();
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

  it('links to the step of the origin while none is chosen', async () => {
    const user = await openValues(draft(rigger), 'Fixed numbers');

    expect(screen.getByText('A bonus for these values comes with your choice in the step Origin.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Go to Origin' }));

    await waitFor(() => expect(previewReport()).toMatchObject({ workflow: { step: 'origin' } }));
  });
});
