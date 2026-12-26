import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import {
  type CharacterDraft,
  type DerivedStats,
  pluginKey,
  type RollDescription,
  type SheetField,
} from '@lorewyrm/plugin-api';

import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { Providers } from '../test/render-app';
import { createTestPluginHost, testBundle } from '../test/test-plugin-host';
import { CharacterSheet } from './character-sheet';

const bundle = testBundle('dnd-2024');
const character: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 16, dex: 14, con: 14, int: 8, wis: 12, cha: 10 },
  choices: {},
  entries: [],
};
const stats: DerivedStats = {
  values: { str: 16, strModifier: 3 },
  texts: { armorTraining: { en: 'No training with Leather Armor.\nNo spells can be cast.' } },
};
const reason = 'No training with Leather Armor';
const disadvantage = { tone: 'unfavorable' as const, label: 'Disadvantage', short: 'D', reason };
const impossible = { tone: 'impossible' as const, label: 'Cannot be made', short: 'X', reason };
const rolls = (marked: boolean): RollDescription[] => [
  {
    id: 'save-str',
    type: 'save',
    modifier: 5,
    dice: marked ? '2d20kl1+5' : '1d20+5',
    text: '2d20kl1+5',
    ...(marked && { circumstance: disadvantage }),
  },
  {
    id: 'burden',
    type: 'check',
    modifier: 3,
    dice: '1d20+3',
    text: '1d20+3',
    ...(marked && { circumstance: impossible }),
  },
  {
    id: 'bolt',
    type: 'attack',
    entry: 'dnd-2024:spell:bolt',
    label: 'Bolt',
    text: '1d20+4',
    damage: [{ id: 'hit', type: 'damage', text: '1d10 Fire' }],
    ...(marked && { circumstance: impossible }),
  },
  {
    id: 'flame-save',
    type: 'save',
    entry: 'dnd-2024:spell:flame',
    label: 'Flame',
    text: 'DC 13 DEX',
    ...(marked && { circumstance: impossible }),
  },
  {
    id: 'flame-damage',
    type: 'damage',
    entry: 'dnd-2024:spell:flame',
    label: 'Flame',
    text: '1d8 Radiant',
    ...(marked && { circumstance: impossible }),
  },
];
const fields = [
  { id: 'str', widget: 'ability', bind: 'values.str', rolls: ['save-str'], label: { en: 'Strength' } },
  { id: 'save', widget: 'roll', bind: 'rolls', roll: 'save-str', label: { en: 'Save' } },
  { id: 'bolt', widget: 'roll', bind: 'rolls', roll: 'bolt', label: { en: 'Cast' } },
  { id: 'attacks', widget: 'attacks', bind: 'rolls', label: { en: 'Attacks' } },
  { id: 'burden', widget: 'number', bind: 'values.str', roll: 'burden', label: { en: 'Burden' } },
  { id: 'training', widget: 'text', bind: 'texts.armorTraining', label: { en: 'Armor' }, hideEmpty: true },
  { id: 'strength', widget: 'text', bind: 'texts.armorStrength', label: { en: 'Weight' }, hideEmpty: true },
] as [SheetField, ...SheetField[]];
const pack = {
  ...bundle.pack,
  sheet: { sections: [{ id: 'own', label: { en: 'Own' }, fields }] },
};

function renderSheet(marked: boolean) {
  const host = {
    deriveStats: () => Promise.resolve(stats),
    describeRolls: () => Promise.resolve(rolls(marked)),
  };
  return render(
    <Providers>
      <PluginHostProvider createPluginHost={() => createTestPluginHost([bundle], host)}>
        <CharacterSheet pack={pack} pluginId={pluginKey(bundle.manifest)} character={character} />
      </PluginHostProvider>
    </Providers>,
  );
}

describe('A roll with a circumstance on the sheet', () => {
  it('has no mark without one and shows the dice', async () => {
    const { container } = renderSheet(false);

    const attack = await screen.findByRole('row', { name: /^Bolt/ });
    expect(attack).toHaveTextContent('1d20+4');
    expect(attack).toHaveTextContent('1d10 Fire');
    expect(screen.queryByRole('button', { name: /Disadvantage|Cannot/ })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('is marked in the ability, the roll widget and the attack table, with the reason on demand', async () => {
    const user = userEvent.setup();
    const { container } = renderSheet(true);

    const strength = await screen.findByRole('group', { name: 'Strength' });
    const mark = within(strength).getByRole('button', { name: `Disadvantage: ${reason}` });
    expect(mark).toHaveTextContent('D');
    expect(within(strength).getByRole('listitem')).toHaveTextContent('+5');
    expect(screen.getAllByRole('button', { name: `Disadvantage: ${reason}` })).toHaveLength(2);
    await expectNoAxeViolations(container);

    await user.click(mark);
    expect(await screen.findByRole('dialog', { name: 'Disadvantage' })).toHaveTextContent(reason);
  });

  it('puts the mark at the button and drops one of the two dice', async () => {
    const user = userEvent.setup();
    renderSheet(true);

    const strength = await screen.findByRole('group', { name: 'Strength' });
    await user.click(within(strength).getByRole('button', { name: 'Roll Strength saving throw: 2d20kl1+5' }));

    expect(await screen.findByRole('region', { name: /Notifications/ })).toHaveTextContent('does not count');
  });

  it('keeps the value of a card with an impossible roll readable, with the reason and without a button', async () => {
    renderSheet(true);

    const card = (await screen.findByText('Burden')).parentElement!;
    expect(card).toHaveTextContent('16');
    expect(within(card).getByRole('button', { name: `Cannot be made: ${reason}` })).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /^Roll/ })).not.toBeInTheDocument();
  });

  it('shows no dice for an impossible roll', async () => {
    renderSheet(true);

    const attack = await screen.findByRole('row', { name: /^Bolt/ });
    expect(within(attack).getByRole('button', { name: `Cannot be made: ${reason}` })).toHaveTextContent('X');
    expect(attack).not.toHaveTextContent('1d20+4');
    expect(attack).not.toHaveTextContent('1d10 Fire');
    expect(screen.getByRole('region', { name: 'Own' })).not.toHaveTextContent('1d20+4');
  });

  it('shows neither the DC nor the separate damage of an impossible save', async () => {
    const { unmount } = renderSheet(false);
    const possible = await screen.findByRole('row', { name: /^Flame/ });
    expect(possible).toHaveTextContent('DC 13 DEX');
    expect(possible).toHaveTextContent('1d8 Radiant');
    unmount();

    renderSheet(true);
    const save = await screen.findByRole('row', { name: /^Flame/ });
    expect(within(save).getByRole('button', { name: `Cannot be made: ${reason}` })).toHaveTextContent('X');
    expect(save).not.toHaveTextContent('DC 13 DEX');
    expect(save).not.toHaveTextContent('1d8 Radiant');
  });

  it('shows a text of the plugin line by line and hides one it does not send', async () => {
    renderSheet(true);

    expect(await screen.findByText('No spells can be cast.')).toBeInTheDocument();
    expect(screen.getByText('No training with Leather Armor.')).toBeInTheDocument();
    expect(screen.queryByText('Weight')).not.toBeInTheDocument();
  });
});
