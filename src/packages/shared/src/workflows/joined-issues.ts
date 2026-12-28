import type { StepIssue } from '@lorewyrm/plugin-api';

import { joinedByList } from '../features/chosen-lists';
import type { OfferedChoice } from '../features/offered-choices';

// Each choice of a joined list by the key of its field.
export function listKeysOf(offered: readonly OfferedChoice[]): ReadonlyMap<string, string> {
  const steps = new Map<string, OfferedChoice[]>();
  for (const open of offered.filter(({ step }) => step.kind === 'choices')) {
    steps.set(open.step.id, [...(steps.get(open.step.id) ?? []), open]);
  }
  return new Map(
    [...steps.values()].flatMap((asked) =>
      joinedByList(asked).flatMap((group) => group.map(({ key }) => [key, group[0]!.key] as const)),
    ),
  );
}

// The issues of one joined list as one, the player sees one field.
export function onePerList(issues: readonly StepIssue[], listKeys: ReadonlyMap<string, string>): StepIssue[] {
  const found = new Map<string | number, StepIssue[]>();
  issues.forEach((issue, position) => {
    const id = (issue.choice && listKeys.get(issue.choice)) ?? position;
    found.set(id, [...(found.get(id) ?? []), issue]);
  });
  return [...found.values()].map((same) => ({
    ...same[0]!,
    message: [...new Set(same.map(({ message }) => message))].join(' '),
  }));
}
