import type { DerivedStats } from '@lorewyrm/plugin-api';

import { type ChosenList, chosenPicks, readableMembers } from './chosen-lists';

type Choices = Parameters<typeof chosenPicks>[1];

type ShownLists = {
  lists: readonly ChosenList[];
  changeable: readonly ChosenList[];
  isLocked: (entryId: string) => boolean;
};

export function featureRows(
  entryIds: readonly string[],
  { entries = [] }: Pick<DerivedStats, 'entries'>,
  choices: Choices,
  { lists, changeable, isLocked }: ShownLists,
): string[] {
  const grouped = new Set(entries.flatMap(({ id, group }) => (group ? [id] : [])));
  const pickedOf = (shown: readonly ChosenList[]) =>
    new Set(
      shown.flatMap((list) =>
        chosenPicks({ members: readableMembers(list, isLocked) }, choices).entries.map(({ id }) => id),
      ),
    );
  const showingPicksOf = (ids: ReadonlySet<string>) =>
    lists.filter(({ featureId }) => featureId !== null && ids.has(featureId) && !isLocked(featureId));

  const picked = pickedOf(showingPicksOf(new Set(entryIds)));
  const features = new Set(entryIds.filter((id) => grouped.has(id) || !picked.has(id)));
  const loose = changeable.filter(({ featureId }) => !features.has(featureId ?? ''));
  const shownAsChosen = pickedOf([...showingPicksOf(features), ...loose]);

  return entryIds.filter((id) => grouped.has(id) || !shownAsChosen.has(id));
}
