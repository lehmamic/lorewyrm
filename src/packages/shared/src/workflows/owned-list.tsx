import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import type { OwnedOption } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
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

export function OwnedList({ owned, sheet }: { owned: readonly OwnedOption[]; sheet: CharacterSheetData | null }) {
  const { t } = useLingui();
  const titleId = useId();
  const noteId = useId();

  if (owned.length === 0) {
    return null;
  }
  return (
    <OwnedRoot>
      <OwnedTitle id={titleId}>{t`Already yours`}</OwnedTitle>
      <OwnedNote id={noteId}>{t`These do not count towards what you choose here.`}</OwnedNote>
      <OwnedItems aria-labelledby={titleId} aria-describedby={noteId}>
        {owned.map(({ id, label, origin, description }) => (
          <OwnedItem key={`${id} ${origin}`}>
            <span>{label}</span>
            <OptionBonus option={{ roll: rollOf(sheet, id) }} />
            <OwnedOrigin>{t`Origin: ${origin}`}</OwnedOrigin>
            {description && <OwnedDescription>{description}</OwnedDescription>}
          </OwnedItem>
        ))}
      </OwnedItems>
    </OwnedRoot>
  );
}
