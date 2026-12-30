import { useLingui } from '@lingui/react/macro';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { ControlSize, IconButton } from '@lorewyrm/design-system';

import { CompendiumEntryHover } from '../compendium/compendium-entry-hover';
import type { LootItem } from '../loot/loot-item';
import { campaignNpcsPath, campaignStatblocksPath } from '../routing/app-path';
import type { EntrySearchScope } from '../statblocks/use-entry-search';
import { CombatantQuantity, CombatantSideChoice } from './combatant-controls';
import {
  CombatantCard,
  CombatantControls,
  CombatantHeading,
  CombatantKind,
  CombatantLootArea,
  CombatantName,
  CombatantRemove,
} from './combatant-item.styled';
import { CombatantLoot } from './combatant-loot';
import type { CombatantRow } from './combatant-row';
import { LootPopover } from './loot-popover';
import { useCombatantKind } from './use-combatant-kind';

export type CombatantItemProps = {
  campaignId: string;
  row: CombatantRow;
  lootScope: EntrySearchScope;
  onChange: (patch: Partial<CombatantRow>) => void;
  onRemove: () => void;
};

export function CombatantItem({ campaignId, row, lootScope, onChange, onRemove }: CombatantItemProps) {
  const { t } = useLingui();
  const kindOf = useCombatantKind();
  const { name, entryId, statblockId, npcId, side, quantity, loot } = row;

  const link = (): ReactNode => {
    if (entryId) {
      return <CompendiumEntryHover entryId={entryId}>{name}</CompendiumEntryHover>;
    }
    const path = statblockId
      ? campaignStatblocksPath(campaignId, statblockId)
      : campaignNpcsPath(campaignId, npcId ?? undefined);
    return <Link to={path}>{name}</Link>;
  };

  return (
    <CombatantCard asChild>
      <li aria-label={name}>
        <CombatantHeading>
          <CombatantName>{link()}</CombatantName>
          <CombatantKind>{kindOf(row)}</CombatantKind>
        </CombatantHeading>
        <CombatantControls>
          {!npcId && (
            <CombatantQuantity name={name} quantity={quantity} onChange={(next) => onChange({ quantity: next })} />
          )}
          <CombatantSideChoice name={name} side={side} onChange={(next) => onChange({ side: next })} />
          <LootPopover
            owner={name}
            scope={lootScope}
            items={loot}
            quantity={quantity}
            onChange={(items: LootItem[]) => onChange({ loot: items })}
          />
        </CombatantControls>
        <CombatantRemove>
          <IconButton label={t`Remove ${name}`} icon={<X aria-hidden />} size={ControlSize.Small} onClick={onRemove} />
        </CombatantRemove>
        {loot.length > 0 && (
          <CombatantLootArea>
            <CombatantLoot owner={name} items={loot} quantity={quantity} />
          </CombatantLootArea>
        )}
      </li>
    </CombatantCard>
  );
}
