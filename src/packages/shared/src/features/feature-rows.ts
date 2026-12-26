import type { DerivedStats } from '@lorewyrm/plugin-api';

import { type ChosenList, chosenPicks } from './chosen-lists';

type Choices = Parameters<typeof chosenPicks>[1];

export function featureRows(
  entryIds: readonly string[],
  { entries = [] }: Pick<DerivedStats, 'entries'>,
  lists: readonly ChosenList[],
  choices: Choices,
): string[] {
  const grouped = new Set(entries.flatMap(({ id, group }) => (group ? [id] : [])));
  const pickedOf = (shown: readonly ChosenList[]) =>
    new Set(shown.flatMap((list) => chosenPicks(list, choices).entryIds));
  const belongsTo = (ids: ReadonlySet<string>) =>
    lists.filter(({ featureId }) => featureId !== null && ids.has(featureId));

  const picked = pickedOf(belongsTo(new Set(entryIds)));
  const features = new Set(entryIds.filter((id) => grouped.has(id) || !picked.has(id)));
  const loose = lists.filter(({ featureId, changing }) => changing.length > 0 && !features.has(featureId ?? ''));
  const shownAsChosen = pickedOf([...belongsTo(features), ...loose]);

  return entryIds.filter((id) => grouped.has(id) || !shownAsChosen.has(id));
}
