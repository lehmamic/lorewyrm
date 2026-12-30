import { useLingui } from '@lingui/react/macro';
import { ChevronRight } from 'lucide-react';
import { useId, useState } from 'react';

import { countedName, type LootItem } from '../loot/loot-item';
import { LootList } from '../loot/loot-list';
import { CombatantLootItems, CombatantLootSummary, CombatantLootToggle } from './combatant-loot.styled';

export type CombatantLootProps = {
  owner: string;
  items: readonly LootItem[];
  quantity: number;
};

export function CombatantLoot({ owner, items, quantity }: CombatantLootProps) {
  const { t } = useLingui();
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const summary = items
    .map(({ text, count, name, entryId }) => text ?? countedName(count, name ?? entryId ?? ''))
    .join(', ');
  const label = isOpen ? t`Loot` : t`Loot: ${summary}`;

  return (
    <div>
      <CombatantLootToggle
        type="button"
        aria-label={`${label}: ${owner}`}
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => setIsOpen((current) => !current)}
      >
        <ChevronRight aria-hidden />
        <CombatantLootSummary>{label}</CombatantLootSummary>
      </CombatantLootToggle>
      {/* Hidden instead of removed, so that a rolled result stays. */}
      <CombatantLootItems id={listId} hidden={!isOpen}>
        <LootList items={items} quantity={quantity} />
      </CombatantLootItems>
    </div>
  );
}
