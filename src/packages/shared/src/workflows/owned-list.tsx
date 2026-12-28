import { Trans, useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import type { PluginPack } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import { EntryName } from '../links/entry-name';
import { PluginText } from '../links/plugin-text';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import type { ShownOwnedOption } from './fixed-owned';
import { OptionBonus } from './option-bonus';
import {
  OwnedDescription,
  OwnedItem,
  OwnedItems,
  OwnedNote,
  OwnedOrigin,
  OwnedRoot,
  OwnedTitle,
} from './owned-list.styled';
import { rollOf } from './roll-of';

type OwnedListProps = {
  owned: readonly ShownOwnedOption[];
  pack: PluginPack;
  sheet: CharacterSheetData | null;
  title?: string;
};

export function OwnedList({ owned, pack, sheet, title }: OwnedListProps) {
  const { t } = useLingui();
  const titleId = useId();
  const noteId = useId();
  const find = useFindEntry(pack);
  useLoadRuleEntries(owned.map(({ id }) => id).filter((id) => id.includes(':')));

  if (owned.length === 0) {
    return null;
  }
  return (
    <OwnedRoot>
      <OwnedTitle id={titleId}>{title ?? t`Already yours`}</OwnedTitle>
      <OwnedNote id={noteId}>{t`These do not count towards what you choose here.`}</OwnedNote>
      <OwnedItems aria-labelledby={titleId} aria-describedby={noteId}>
        {owned.map(({ id, label, origin, originEntryId, description }) => {
          const source = originEntryId ? (
            <EntryName entryId={originEntryId}>{origin}</EntryName>
          ) : (
            <PluginText>{origin}</PluginText>
          );
          return (
            <OwnedItem key={`${id} ${origin}`}>
              <span>{find(id) ? <EntryName entryId={id}>{label}</EntryName> : <PluginText>{label}</PluginText>}</span>
              <OptionBonus option={{ roll: rollOf(sheet, id) }} />
              <OwnedOrigin>
                <Trans>Origin: {source}</Trans>
              </OwnedOrigin>
              {description && (
                <OwnedDescription>
                  <PluginText self={id}>{description}</PluginText>
                </OwnedDescription>
              )}
            </OwnedItem>
          );
        })}
      </OwnedItems>
    </OwnedRoot>
  );
}
