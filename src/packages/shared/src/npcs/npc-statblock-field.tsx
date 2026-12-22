import { useLingui } from '@lingui/react/macro';
import { X } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';

import { Button, ControlSize, IconButton } from '@lorewyrm/design-system';

import { StatblockPicker } from '../statblocks/statblock-picker';
import type { EntrySearchScope } from '../statblocks/use-entry-search';
import { NpcControl, NpcControlWide, StatblockChoice, StatblockChoiceName } from './npc.styled';
import type { NpcStatblockChoice } from './npc-draft';

export type NpcStatblockFieldProps = {
  scope: EntrySearchScope;
  statblocks: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  value: NpcStatblockChoice | null;
  name: string;
  link?: ReactNode;
  isDisabled?: boolean;
  onChange: (value: NpcStatblockChoice | null) => void;
};

export function NpcStatblockField({
  scope,
  statblocks,
  value,
  name,
  link,
  isDisabled = false,
  onChange,
}: NpcStatblockFieldProps) {
  const { t } = useLingui();
  const [isPicking, setIsPicking] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  return (
    <NpcControl>
      {value && (
        <StatblockChoice>
          <StatblockChoiceName>{link ?? name}</StatblockChoiceName>
          <IconButton
            label={t`Remove ${name}`}
            icon={<X aria-hidden />}
            disabled={isDisabled}
            onClick={() => {
              onChange(null);
              toggleRef.current?.focus();
            }}
          />
        </StatblockChoice>
      )}
      <Button
        ref={toggleRef}
        size={ControlSize.Small}
        aria-expanded={isPicking}
        disabled={isDisabled}
        onClick={() => setIsPicking((current) => !current)}
      >
        {value ? t`Change the stat block` : t`Choose a stat block`}
      </Button>
      {isPicking && (
        <NpcControlWide>
          <StatblockPicker
            {...scope}
            label={t`Search a stat block`}
            statblocks={statblocks}
            value={value && { ...value, name }}
            onChange={(source) => {
              onChange(source);
              setIsPicking(false);
              toggleRef.current?.focus();
            }}
          />
        </NpcControlWide>
      )}
    </NpcControl>
  );
}
