import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { TooltipProvider } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { createRuleEntries } from '../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { Providers } from '../test/render-app';
import type { Fighter } from './fight-order';
import { FighterRow } from './fighter-row';

const pack: PluginPack = {
  entries: [
    { id: 'demo:condition:dazed', type: 'condition', name: { en: 'Dazed' }, replaces: ['demo:condition:dizzy'] },
  ],
};

const goblin: Fighter = {
  id: 'combatant-1-1',
  combatantId: 'combatant-1',
  characterId: null,
  name: 'Goblin',
  number: 1,
  side: 'OPPONENT',
  groupKey: 'goblin',
  initiative: 12,
  initiativeBonus: 1,
  maximumHitPoints: 7,
  damage: 0,
  conditions: [{ entryId: 'demo:condition:dizzy', level: 1 }],
  isOut: false,
};

function Row({ onChange }: { onChange: (fighter: Fighter) => void }) {
  const find = useFindEntry(pack);

  return (
    <FighterRow
      fighter={goblin}
      label="Goblin"
      reference={null}
      round={1}
      rules={{
        initiative: null,
        conditions: {
          options: [{ value: 'demo:condition:dazed', label: 'Dazed' }],
          levels: { 'demo:condition:dazed': 3 },
          nameOf: (id) => find(id)?.name.en ?? id,
          idOf: (id) => find(id)?.id ?? id,
        },
      }}
      onChange={(_, change) => onChange(change(goblin))}
      onTakeOut={() => undefined}
    />
  );
}

describe('FighterRow', () => {
  it('shows and changes a condition that is saved with a former id', async () => {
    const onChange = vi.fn();
    const entries = createRuleEntries(pack, {
      byFilter: () => Promise.resolve([]),
      byIds: () => Promise.resolve([]),
    });
    render(
      <Providers>
        <TooltipProvider>
          <RuleEntriesContext value={entries}>
            <Row onChange={onChange} />
          </RuleEntriesContext>
        </TooltipProvider>
      </Providers>,
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Raise Dazed' }));

    expect(onChange).toHaveBeenCalledWith({ ...goblin, conditions: [{ entryId: 'demo:condition:dazed', level: 2 }] });
  });
});
