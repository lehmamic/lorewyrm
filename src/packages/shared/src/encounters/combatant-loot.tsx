import { useLingui } from '@lingui/react/macro';
import { ChevronRight } from 'lucide-react';
import { useId, useState } from 'react';

import { countedName, type LootItem } from '../loot/loot-item';
import { LootList } from '../loot/loot-list';
import { CombatantLootItems, CombatantLootSummary, CombatantLootToggle } from './combatant-loot.styled';

export type CombatantLootProps = {
  items: readonly LootItem[];
  quantity: number;
};

export function CombatantLoot({ items, quantity }: CombatantLootProps) {
  const { t } = useLingui();
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const summary = items
    .map(({ text, count, name, entryId }) => text ?? countedName(count, name ?? entryId ?? ''))
    .join(', ');

  return (
    <div>
      <CombatantLootToggle
        type="button"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => setIsOpen((current) => !current)}
      >
        <ChevronRight aria-hidden />
        <CombatantLootSummary>{isOpen ? t`Loot` : t`Loot: ${summary}`}</CombatantLootSummary>
      </CombatantLootToggle>
      {/* Hidden instead of removed, so that a rolled result stays. */}
      <CombatantLootItems id={listId} hidden={!isOpen}>
        <LootList items={items} quantity={quantity} />
      </CombatantLootItems>
    </div>
  );
}
