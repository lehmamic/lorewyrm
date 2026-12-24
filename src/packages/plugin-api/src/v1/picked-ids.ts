import type { ChoiceSelection } from './schema-types.ts';

export function pickedIds(selection: ChoiceSelection | undefined): string[] {
  return [
    ...(selection?.options ?? []),
    ...(selection?.entries ?? []),
    ...Object.keys(selection?.assign ?? {}),
    ...Object.entries(selection?.spend ?? {}).flatMap(([target, spent]) => (spent > 0 ? [target] : [])),
  ];
}
