import { describe, expect, it } from 'vitest';

import type { ChosenList } from './chosen-lists';
import { featureRows } from './feature-rows';

function list(featureId: string | null, key: string, isChanging = false): ChosenList {
  const member = { key, choice: { id: 'pick', type: 'pick' as const }, step: { id: 'step', kind: 'choices' as const } };
  return {
    id: key,
    list: null,
    featureId,
    members: [member] as unknown as ChosenList['members'],
    changing: (isChanging ? [member] : []) as unknown as ChosenList['changing'],
    isGap: false,
    occasions: [],
  };
}

const stats = { entries: [{ id: 'f:opener' }, { id: 'f:kept', group: 'post' }] };
const choices = {
  'a#one': { entries: ['f:picked', 'f:kept'] },
  'create#free': { entries: ['f:loose'] },
  'f:picked#nested': { entries: ['f:deeper'] },
};
const ids = ['f:opener', 'f:kept', 'f:picked', 'f:loose', 'f:deeper'];

type Shown = { changeable?: ChosenList[]; locked?: string };
const rowsOf = (lists: ChosenList[], { changeable = [], locked }: Shown = {}, made = choices) =>
  featureRows(ids, stats, made, { lists, changeable, isLocked: (id) => id === locked });

describe('featureRows', () => {
  it('does not repeat an entry shown as chosen, unless it has a group', () => {
    expect(rowsOf([list('f:opener', 'a#one')])).toEqual(['f:opener', 'f:kept', 'f:loose', 'f:deeper']);
  });

  it('counts the picks of a changeable choice without a visible feature as shown, but not of a fixed one', () => {
    const free = [list(null, 'create#free', true)];

    expect(rowsOf(free, { changeable: free })).not.toContain('f:loose');
    expect(rowsOf([list(null, 'create#free')])).toContain('f:loose');
  });

  it('keeps the picks of a choice that has no pencil here, as it is shown nowhere else', () => {
    expect(rowsOf([list(null, 'create#free', true)])).toContain('f:loose');
  });

  it('keeps the picks that a closed book hides under their feature', () => {
    const owned = { 'b:calling:one#one': { entries: ['f:picked'] } } as unknown as typeof choices;

    expect(rowsOf([list('f:opener', 'a#one')], { locked: 'f:opener' })).toContain('f:picked');
    expect(rowsOf([list('f:opener', 'b:calling:one#one')], { locked: 'b:calling:one' }, owned)).toContain('f:picked');
  });

  it('keeps the picks of a fixed choice whose feature is itself only shown as chosen', () => {
    const lists = [list('f:opener', 'a#one'), list('f:picked', 'f:picked#nested')];

    expect(rowsOf(lists)).toContain('f:deeper');
  });
});
