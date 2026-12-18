import { useLingui } from '@lingui/react/macro';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { ControlSize, IconButton, NumberInput, SegmentedControl } from '@dm-tool/design-system';

import { CompendiumEntryHover } from '../compendium/compendium-entry-hover';
import { useLocale } from '../i18n/locale-provider';
import type { LootItem } from '../loot/loot-item';
import { LootList } from '../loot/loot-list';
import { campaignArticlesPath, campaignStatblocksPath } from '../routing/app-path';
import type { EntrySearchScope } from '../statblocks/use-entry-search';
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
import { CombatantSide } from './combatant-side';
import { LootPopover } from './loot-popover';

const maxQuantity = 50;

export type CombatantItemProps = {
  campaignId: string;
  row: CombatantRow;
  lootScope: EntrySearchScope;
  onChange: (patch: Partial<CombatantRow>) => void;
  onRemove: () => void;
};

export function CombatantItem({ campaignId, row, lootScope, onChange, onRemove }: CombatantItemProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { name, entryId, statblockId, npcId, side, quantity, loot } = row;

  const link = (): ReactNode => {
    if (entryId) {
      return <CompendiumEntryHover entryId={entryId}>{name}</CompendiumEntryHover>;
    }
    const path = statblockId
      ? campaignStatblocksPath(campaignId, statblockId)
      : campaignArticlesPath(campaignId, npcId ?? undefined);
    return <Link to={path}>{name}</Link>;
  };

  return (
    <CombatantRoot aria-label={name}>
      <CombatantLine>
        <CombatantFacts>
          <CombatantHeading>
            <CombatantName>{link()}</CombatantName>
            <CombatantKind>{entryId ? t`Compendium` : statblockId ? t`Own stat block` : t`NPC`}</CombatantKind>
          </CombatantHeading>
          <CombatantControls>
            {!npcId && (
              <NumberInput
                aria-label={t`Number of ${name}`}
                decrementLabel={t`One less`}
                incrementLabel={t`One more`}
                min={1}
                max={maxQuantity}
                size={ControlSize.Small}
                locale={locale}
                value={quantity}
                onValueChange={(next) => next !== null && next !== quantity && onChange({ quantity: Math.round(next) })}
              />
            )}
            <SegmentedControl
              aria-label={t`Side of ${name}`}
              size={ControlSize.Small}
              options={[
                { value: CombatantSide.Enemy, label: t`Enemy` },
                { value: CombatantSide.Ally, label: t`Ally` },
              ]}
              value={side}
              onValueChange={(next) => next !== side && onChange({ side: next as CombatantSide })}
            />
            <LootPopover
              owner={name}
              scope={lootScope}
              items={loot}
              onChange={(items: LootItem[]) => onChange({ loot: items })}
            />
          </CombatantControls>
        </CombatantFacts>
        <IconButton label={t`Remove ${name}`} icon={<X aria-hidden />} size={ControlSize.Small} onClick={onRemove} />
      </CombatantLine>
      {loot.length > 0 && (
        <CombatantLoot>
          <LootList items={loot} />
        </CombatantLoot>
      )}
    </CombatantRoot>
  );
}
