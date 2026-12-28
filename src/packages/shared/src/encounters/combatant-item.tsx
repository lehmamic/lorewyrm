import { useLingui } from '@lingui/react/macro';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { ControlSize, IconButton } from '@lorewyrm/design-system';

import { CompendiumEntryHover } from '../compendium/compendium-entry-hover';
import type { LootItem } from '../loot/loot-item';
import { LootList } from '../loot/loot-list';
import { campaignNpcsPath, campaignStatblocksPath } from '../routing/app-path';
import type { EntrySearchScope } from '../statblocks/use-entry-search';
import { CombatantQuantity, CombatantSideChoice } from './combatant-controls';
import {
  CombatantControls,
  CombatantFacts,
  CombatantHeading,
  CombatantKind,
  CombatantLine,
  CombatantLoot,
  CombatantName,
  CombatantRoot,
} from './combatant-item.styled';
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
    <CombatantRoot aria-label={name}>
      <CombatantLine>
        <CombatantFacts>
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
        </CombatantFacts>
        <IconButton label={t`Remove ${name}`} icon={<X aria-hidden />} size={ControlSize.Small} onClick={onRemove} />
      </CombatantLine>
      {loot.length > 0 && (
        <CombatantLoot>
          <LootList items={loot} quantity={quantity} />
        </CombatantLoot>
      )}
    </CombatantRoot>
  );
}
