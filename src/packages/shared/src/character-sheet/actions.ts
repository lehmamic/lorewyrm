import type { ActionGroup, ActionMark, RollDescription, SheetAction } from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';
import { isImpossible } from './roll-circumstance';
import { damageOf, isAttackRoll, resourceOf, type SheetContent, type ShownResource } from './sheet-content';
import { missingValue } from './widgets/widget-props';

export type ShownCheck = { roll: RollDescription; damage: RollDescription[] };

export type StarredMark = { label: string; entry: string };

export type ShownMark = StarredMark | { label: string; description: string };

export type ShownAction = {
  id: string;
  name: string;
  group: string | null;
  checks: ShownCheck[];
  damage: RollDescription[];
  properties: string | null;
  description: string | null;
  resource: ShownResource | null;
  entry: string | null;
  isGeneral: boolean;
  range: string | null;
  marks: ShownMark[];
};

export type ActionPlace = 'attack' | 'feature' | 'general';

export type ActionFilter =
  { kind: 'all' } | { kind: 'attack' } | { kind: 'group'; id: string } | { kind: 'other' } | { kind: 'limited' };

function withoutRepeats(rolls: readonly RollDescription[]): RollDescription[] {
  return rolls.filter((roll, index) => rolls.findIndex(({ id }) => id === roll.id) === index);
}

function damageInOrder(rolls: readonly RollDescription[]): RollDescription[] {
  const damage = withoutRepeats(rolls);
  const base = damage.find(({ alternative }) => !alternative);
  return base ? [base, ...damage.filter((roll) => roll !== base)] : damage;
}

function damageOfOnlyCheck(named: readonly RollDescription[], own: readonly RollDescription[]): RollDescription[] {
  return [...named.map((roll) => own.find(({ id }) => id === roll.id) ?? roll), ...own];
}

function shownMark(mark: ActionMark, localize: Localize): ShownMark {
  const label = localize(mark.label);
  return 'entry' in mark ? { label, entry: mark.entry } : { label, description: localize(mark.description) };
}

export function joinedRolls(
  referenced: readonly RollDescription[],
  rolls: readonly RollDescription[],
): Pick<ShownAction, 'checks' | 'damage'> {
  const named = referenced.filter(({ type }) => type === 'damage');
  const checks = referenced
    .filter(({ type }) => type !== 'damage')
    .map((roll, _, { length }): ShownCheck => {
      const own = damageOf(roll, rolls);
      return { roll, damage: damageInOrder(length === 1 ? damageOfOnlyCheck(named, own) : own) };
    });
  const owned = new Set(checks.flatMap(({ damage }) => damage.map(({ id }) => id)));
  return { checks, damage: damageInOrder(named.filter(({ id }) => !owned.has(id))) };
}

function shownAction(
  action: SheetAction,
  content: SheetContent,
  localize: Localize,
  groups: readonly ActionGroup[],
): ShownAction {
  const { rolls } = content.data;
  const referenced = (action.rolls ?? []).flatMap((id) => rolls.find((roll) => roll.id === id) ?? []);
  const notes = [...new Set(referenced.flatMap((roll) => roll.notes ?? []))].join(', ');

  return {
    id: action.id,
    name: localize(action.label),
    group: groups.find(({ id }) => id === action.group)?.id ?? null,
    ...joinedRolls(referenced, rolls),
    properties: action.properties ? localize(action.properties) : notes || null,
    description: action.description ? localize(action.description) : null,
    resource: action.resource ? resourceOf(action.resource, content) : null,
    entry: action.entry ?? null,
    isGeneral: action.general ?? false,
    range: action.range ? localize(action.range) : null,
    marks: (action.marks ?? []).map((mark) => shownMark(mark, localize)),
  };
}

export function shownActions(
  content: SheetContent,
  localize: Localize,
  groups: readonly ActionGroup[] = [],
): ShownAction[] {
  return (content.data.stats.actions ?? []).map((action) => shownAction(action, content, localize, groups));
}

export function damageText(
  damage: readonly RollDescription[],
  circumstance?: RollDescription['circumstance'],
): string | null {
  if (damage.length === 0) {
    return null;
  }
  if (isImpossible(circumstance)) {
    return missingValue;
  }
  return damage
    .map(({ text, label, alternative }, index) => {
      if (index === 0) {
        return text;
      }
      return alternative ? ` / ${label ? `${label} ` : ''}${text}` : ` + ${text}`;
    })
    .join('');
}

export function filterValue(filter: ActionFilter): string {
  return filter.kind === 'group' ? `group-${filter.id}` : filter.kind;
}

export function matchesFilter(action: ShownAction, filter: ActionFilter): boolean {
  switch (filter.kind) {
    case 'all':
      return true;
    case 'attack':
      return action.checks.some(({ roll, damage }) => isAttackRoll(roll, [...damage, ...action.damage]));
    case 'group':
      return action.group === filter.id;
    case 'other':
      return action.group === null;
    case 'limited':
      return action.resource !== null;
  }
}

export function starredMarks(action: ShownAction, isEntryRow: boolean): StarredMark[] {
  if (isEntryRow || !matchesFilter(action, { kind: 'attack' })) {
    return [];
  }
  return action.marks.filter((mark) => 'entry' in mark);
}

export function placeOf(action: ShownAction): ActionPlace {
  if (matchesFilter(action, { kind: 'attack' })) {
    return 'attack';
  }
  const hasNothingToUse = action.checks.length === 0 && action.damage.length === 0 && action.resource === null;
  return action.isGeneral && hasNothingToUse ? 'general' : 'feature';
}

export function offeredFilters(actions: readonly ShownAction[], groups: readonly ActionGroup[]): ActionFilter[] {
  const filters: ActionFilter[] = [
    { kind: 'attack' },
    ...groups.map(({ id }): ActionFilter => ({ kind: 'group', id })),
    { kind: 'other' },
    { kind: 'limited' },
  ];
  return [{ kind: 'all' }, ...filters.filter((filter) => actions.some((action) => matchesFilter(action, filter)))];
}
