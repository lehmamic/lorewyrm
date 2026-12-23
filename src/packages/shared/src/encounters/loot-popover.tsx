import { useLingui } from '@lingui/react/macro';
import { Gem } from 'lucide-react';

import { Button, ControlSize, Popover, PopoverContent, PopoverTrigger } from '@lorewyrm/design-system';

import { LootEditor, type LootEditorProps } from '../loot/loot-editor';
import { LootPopoverBody } from './loot-popover.styled';

export type LootPopoverProps = LootEditorProps & {
  owner: string;
};

export function LootPopover({ owner, items, ...props }: LootPopoverProps) {
  const { t } = useLingui();
  const count = items.length;
  const label = count > 0 ? t`Loot (${count})` : t`Loot`;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size={ControlSize.Small} iconStart={<Gem aria-hidden />} aria-label={`${label}: ${owner}`}>
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={t`Loot of ${owner}`}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).querySelector('input')?.focus();
        }}
      >
        <LootPopoverBody>
          <LootEditor items={items} {...props} />
        </LootPopoverBody>
      </PopoverContent>
    </Popover>
  );
}
