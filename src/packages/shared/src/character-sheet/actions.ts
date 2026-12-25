import type { ActionGroup, RollDescription, SheetAction } from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';
import { isImpossible } from './roll-circumstance';
import { damageOf, isAttackRoll, resourceOf, type SheetContent, type ShownResource } from './sheet-content';
import { missingValue } from './widgets/widget-props';

export type ShownCheck = { roll: RollDescription; damage: RollDescription[] };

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
};

export type ActionFilter =
  { kind: 'all' } | { kind: 'attack' } | { kind: 'group'; id: string } | { kind: 'other' } | { kind: 'limited' };

function withoutRepeats(rolls: readonly RollDescription[]): RollDescription[] {
  return rolls.filter((roll, index) => rolls.findIndex(({ id }) => id === roll.id) === index);
}

function shownAction(
  action: SheetAction,
  content: SheetContent,
  localize: Localize,
  groups: readonly ActionGroup[],
): ShownAction {
  const { rolls } = content.data;
  const referenced = (action.rolls ?? []).flatMap((id) => rolls.find((roll) => roll.id === id) ?? []);
  const named = referenced.filter(({ type }) => type === 'damage');
  const checks = referenced
    .filter(({ type }) => type !== 'damage')
    .map((roll, _, { length }): ShownCheck => ({
      roll,
      damage: withoutRepeats([...(length === 1 ? named : []), ...damageOf(roll, rolls)]),
    }));
  const owned = new Set(checks.flatMap(({ damage }) => damage.map(({ id }) => id)));
  const notes = [...new Set(referenced.flatMap((roll) => roll.notes ?? []))].join(', ');

  return {
    id: action.id,
    name: localize(action.label),
    group: groups.find(({ id }) => id === action.group)?.id ?? null,
    checks,
    damage: withoutRepeats(named.filter(({ id }) => !owned.has(id))),
    properties: action.properties ? localize(action.properties) : notes || null,
    description: action.description ? localize(action.description) : null,
    resource: action.resource ? resourceOf(action.resource, content) : null,
    entry: action.entry ?? null,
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
  return isImpossible(circumstance) ? missingValue : damage.map(({ text }) => text).join(' + ');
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

export function offeredFilters(actions: readonly ShownAction[], groups: readonly ActionGroup[]): ActionFilter[] {
  const filters: ActionFilter[] = [
    { kind: 'attack' },
    ...groups.map(({ id }): ActionFilter => ({ kind: 'group', id })),
    { kind: 'other' },
    { kind: 'limited' },
  ];
  return [{ kind: 'all' }, ...filters.filter((filter) => actions.some((action) => matchesFilter(action, filter)))];
}
