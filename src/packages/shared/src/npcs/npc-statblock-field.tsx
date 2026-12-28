import { useLingui } from '@lingui/react/macro';
import { X } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  ButtonVariant,
  ControlSize,
  IconButton,
} from '@lorewyrm/design-system';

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
  // Choices that are lost with another stat block, so it is asked first
  hasChoices?: boolean;
  onChange: (value: NpcStatblockChoice | null) => void;
};

export function NpcStatblockField({
  scope,
  statblocks,
  value,
  name,
  link,
  isDisabled = false,
  hasChoices = false,
  onChange,
}: NpcStatblockFieldProps) {
  const { t } = useLingui();
  const [isPicking, setIsPicking] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [asked, setAsked] = useState<{ next: NpcStatblockChoice | null } | null>(null);
  const choose = (next: NpcStatblockChoice | null) => {
    if (hasChoices && value && (next?.kind !== value.kind || next.id !== value.id)) {
      setAsked({ next });
    } else {
      onChange(next);
    }
  };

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
              toggleRef.current?.focus();
              choose(null);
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
              setIsPicking(false);
              toggleRef.current?.focus();
              choose(source);
            }}
          />
        </NpcControlWide>
      )}
      <AlertDialog open={asked !== null} onOpenChange={(isOpen) => !isOpen && setAsked(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{asked?.next ? t`Change the stat block?` : t`Remove the stat block?`}</AlertDialogTitle>
            <AlertDialogDescription>{t`The choices made for ${name} are lost.`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t`Cancel`}</AlertDialogCancel>
            <AlertDialogAction variant={ButtonVariant.Destructive} onClick={() => asked && onChange(asked.next)}>
              {asked?.next ? t`Change stat block` : t`Remove stat block`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </NpcControl>
  );
}
