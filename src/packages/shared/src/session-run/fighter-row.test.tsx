import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { TooltipProvider } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { createRuleEntries } from '../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../rule-engine/rule-entries/rule-entries-context';
import { OfferStatus } from '../rule-engine/rule-entries/use-offered-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { loadImagesAtOnce } from '../test/loaded-images';
import { Providers } from '../test/render-app';
import type { Fighter } from './fight-order';
import { FighterRow } from './fighter-row';

const pack: PluginPack = {
  entries: [
    {
      id: 'demo:condition:dazed',
      type: 'condition',
      name: { en: 'Dazed' },
      replaces: ['demo:condition:dizzy', 'demo:condition:woozy'],
    },
  ],
};

const goblin: Fighter = {
  id: 'combatant-1-1',
  combatantId: 'combatant-1',
  characterId: null,
  entryId: null,
  statblockId: null,
  npcId: null,
  avatarImageId: null,
  name: 'Goblin',
  number: 1,
  side: 'OPPONENT',
  groupKey: 'goblin',
  initiative: 12,
  initiativeBonus: 1,
  initiativeDice: null,
  maximumHitPoints: 7,
  damage: 0,
  temporaryHitPoints: 0,
  conditions: [{ entryId: 'demo:condition:dizzy', level: 1 }],
  isOut: false,
  hazardId: null,
};

const dazed = { id: 'demo:condition:dazed', name: 'Dazed', icon: null, highest: 3 };

function Row({ onChange, fighter = goblin }: { onChange: (fighter: Fighter) => void; fighter?: Fighter }) {
  const find = useFindEntry(pack);

  return (
    <FighterRow
      fighter={fighter}
      label="Goblin"
      reference={null}
      round={1}
      rules={{
        hasInventory: false,
        initiative: null,
        conditions: {
          status: OfferStatus.Ready,
          retry: () => undefined,
          offered: [dazed],
          of: (entryId) => {
            const entry = find(entryId);
            const id = entry?.id ?? entryId;
            return id === dazed.id ? dazed : { id, name: id, icon: null, highest: 1 };
          },
        },
      }}
      onChange={(_, change) => onChange(change(fighter))}
      onTakeOut={() => undefined}
      onRemove={() => undefined}
    />
  );
}

function renderRow(fighter: Fighter, onChange: (fighter: Fighter) => void) {
  const entries = createRuleEntries(pack, {
    byFilter: () => Promise.resolve([]),
    byIds: () => Promise.resolve([]),
  });
  render(
    <Providers>
      <TooltipProvider>
        <RuleEntriesContext value={entries}>
          <Row fighter={fighter} onChange={onChange} />
        </RuleEntriesContext>
      </TooltipProvider>
    </Providers>,
  );
}

describe('FighterRow', () => {
  it('shows initials only for a fighter with a character', async () => {
    renderRow(goblin, vi.fn());
    await screen.findByRole('button', { name: 'Change conditions' });

    expect(screen.queryByText('GO')).not.toBeInTheDocument();
  });

  it('shows the avatar of a character, also when out of the fight', async () => {
    loadImagesAtOnce();
    renderRow({ ...goblin, characterId: 'character-1', avatarImageId: 'avatar-1', isOut: true }, vi.fn());

    await waitFor(() => expect(document.querySelector('img')).toHaveAttribute('src', '/images/avatar-1'));
    vi.unstubAllGlobals();
  });

  it('shows the initials of a character without an avatar', async () => {
    renderRow({ ...goblin, name: 'Aria Thorn', characterId: 'character-1', isOut: true }, vi.fn());

    expect(await screen.findByText('AT')).toBeInTheDocument();
  });

  it('shows and changes a condition that is saved with a former id', async () => {
    const onChange = vi.fn();
    renderRow(goblin, onChange);

    await userEvent.click(await screen.findByRole('button', { name: 'Change conditions' }));
    await userEvent.click(screen.getByRole('button', { name: 'Raise Dazed' }));

    expect(onChange).toHaveBeenCalledWith({ ...goblin, conditions: [{ entryId: 'demo:condition:dazed', level: 2 }] });
  });

  it.each([
    ['dizzy', 'dazed', 3],
    ['dazed', 'dizzy', 2],
    ['dizzy', 'woozy', 2],
  ])('sends %s and %s once and keeps the level saved under the new id', async (first, second, level) => {
    const onChange = vi.fn();
    const conditions = [
      { entryId: `demo:condition:${first}`, level: 1 },
      { entryId: `demo:condition:${second}`, level: 2 },
    ];
    renderRow({ ...goblin, conditions }, onChange);

    await userEvent.click(await screen.findByRole('button', { name: 'Change conditions' }));
    await userEvent.click(screen.getByRole('button', { name: 'Raise Dazed' }));

    expect(onChange.mock.calls[0]?.[0]).toEqual({
      ...goblin,
      conditions: [{ entryId: 'demo:condition:dazed', level }],
    });
  });
});
