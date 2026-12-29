import { useLingui } from '@lingui/react/macro';
import { HandCoins } from 'lucide-react';

import {
  ButtonVariant,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@lorewyrm/design-system';

import type { HandedItem } from './handed-items';
import type { LootTarget, LootTargetGroup } from './loot-target';
import { RollControl, TargetItem } from './roll-table.styled';
import { useHandOver } from './use-hand-over';

export function DirectAddToLoot({ target, items }: { target: LootTarget; items: readonly HandedItem[] }) {
  const { t } = useLingui();
  const handOver = useHandOver();

  return (
    <RollControl
      variant={ButtonVariant.Primary}
      iconStart={<HandCoins aria-hidden />}
      onClick={() => void handOver(target, items)}
    >
      {t`Add to loot`}
    </RollControl>
  );
}

type AddToLootMenuProps = { groups: readonly LootTargetGroup[]; items: readonly HandedItem[] };

export function AddToLootMenu({ groups, items }: AddToLootMenuProps) {
  const { t } = useLingui();
  const handOver = useHandOver();
  const filled = groups.filter(({ targets }) => targets.length > 0);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <RollControl iconStart={<HandCoins aria-hidden />}>{t`Add to loot`}</RollControl>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {filled.length === 0 && (
          <TargetItem disabled>{t`Nobody to give it to yet. Add an encounter, an NPC or a character.`}</TargetItem>
        )}
        {filled.map(({ label, targets }) => (
          <DropdownMenuGroup key={label}>
            <DropdownMenuLabel>{label}</DropdownMenuLabel>
            {targets.map((target) => (
              <TargetItem key={target.id} onSelect={() => void handOver(target, items)}>
                {target.name}
              </TargetItem>
            ))}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
