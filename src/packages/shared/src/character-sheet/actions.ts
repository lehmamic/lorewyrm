import type { ActionGroup, RollDescription, SheetAction } from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';
import { isImpossible } from './roll-circumstance';
import { damageOf, isAttackRoll, resourceOf, type SheetContent, type ShownResource } from './sheet-content';
import { missingValue } from './widgets/widget-props';

export type ShownAction = {
  id: string;
  name: string;
  group: string | null;
  checks: RollDescription[];
  damage: RollDescription[];
  properties: string | null;
  description: string | null;
  resource: ShownResource | null;
  entry: string | null;
};

export type ActionFilter =
  { kind: 'all' } | { kind: 'attack' } | { kind: 'group'; id: string } | { kind: 'other' } | { kind: 'limited' };

function shownAction(
  action: SheetAction,
  content: SheetContent,
  localize: Localize,
  groups: readonly ActionGroup[],
): ShownAction {
  const { rolls } = content.data;
  const referenced = (action.rolls ?? []).flatMap((id) => rolls.find((roll) => roll.id === id) ?? []);
  const checks = referenced.filter(({ type }) => type !== 'damage');
  const damage = [
    ...referenced.filter(({ type }) => type === 'damage'),
    ...checks.flatMap((check) => damageOf(check, rolls)),
  ];
  const notes = [...new Set(referenced.flatMap((roll) => roll.notes ?? []))].join(', ');

  return {
    id: action.id,
    name: localize(action.label),
    group: groups.find(({ id }) => id === action.group)?.id ?? null,
    checks,
    damage: damage.filter((roll, index) => damage.findIndex(({ id }) => id === roll.id) === index),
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

export function damageText({ checks, damage }: ShownAction): string | null {
  if (damage.length === 0) {
    return null;
  }
  return checks.some((check) => isImpossible(check.circumstance))
    ? missingValue
    : damage.map(({ text }) => text).join(' + ');
}

export function filterValue(filter: ActionFilter): string {
  return filter.kind === 'group' ? `group-${filter.id}` : filter.kind;
}

export function matchesFilter(action: ShownAction, filter: ActionFilter): boolean {
  switch (filter.kind) {
    case 'all':
      return true;
    case 'attack':
      return action.checks.some((check) => isAttackRoll(check, action.damage));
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
