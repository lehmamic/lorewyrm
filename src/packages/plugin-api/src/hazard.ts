import type { HazardAnswer, Hazards } from './v1/schema-types.ts';

export function hazardAnswerErrors(hazards: Hazards | undefined, { level, levels }: HazardAnswer): string[] {
  if (!hazards) {
    return ['the app calls the hook hazard only for entry types in pack.hazards. Declare pack.hazards.'];
  }
  if (!levels?.length) {
    return [];
  }
  return [
    ...levels.flatMap(({ min, max }, index) => [
      ...(min > max ? [`the range ${min} to ${max} of levels ends before it starts. Give min at most max.`] : []),
      ...(index > 0 && min <= levels[index - 1]!.max
        ? [`the range ${min} to ${max} of levels overlaps the one before it or is out of order. Order levels by min.`]
        : []),
    ]),
    ...(level === undefined
      ? ['the answer has levels and no level. Say which level counts now.']
      : levels.some(({ min, max }) => level >= min && level <= max)
        ? []
        : [`the level ${level} lies in none of the levels. Answer a level of one of the ranges.`]),
  ];
}
