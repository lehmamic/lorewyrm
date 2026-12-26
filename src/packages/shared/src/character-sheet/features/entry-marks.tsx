import { useLingui } from '@lingui/react/macro';

import { Badge, Tone } from '@lorewyrm/design-system';

import { useFindAddition } from '../../characters/additions-context';
import { EntryNote } from '../sheet-field.styled';
import type { WidgetProps } from '../widgets/widget-props';
import { BookNotAvailable, useIsLocked } from './list-picks';

export function useEntryMarks({ character, data }: Pick<WidgetProps, 'character' | 'data'>) {
  const { t } = useLingui();
  const findAddition = useFindAddition();
  const isLocked = useIsLocked();

  return (id: string) => {
    const owned = data.stats.entries ? undefined : character.entries.find((candidate) => candidate.id === id);
    const addition = findAddition(id);
    return (
      <>
        {owned?.quantity !== undefined && owned.quantity > 1 && <span>×{owned.quantity}</span>}
        {owned?.as === 'equipped' && <Badge tone={Tone.Accent}>{t`Equipped`}</Badge>}
        {addition && <Badge tone={Tone.Dm}>{addition.origin}</Badge>}
        {isLocked(id) && <BookNotAvailable />}
        {addition?.note && <EntryNote>{addition.note}</EntryNote>}
      </>
    );
  };
}
