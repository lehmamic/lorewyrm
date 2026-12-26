import { describe, expect, it } from 'vitest';

import type { ChosenList } from './chosen-lists';
import { featureRows } from './feature-rows';

function list(featureId: string | null, key: string, isChanging = false): ChosenList {
  const member = { key, choice: { id: 'pick', type: 'pick' as const }, step: { id: 'step', kind: 'choices' as const } };
  return {
    id: key,
    featureId,
    members: [member] as unknown as ChosenList['members'],
    changing: (isChanging ? [member] : []) as unknown as ChosenList['changing'],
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

describe('featureRows', () => {
  it('does not repeat an entry shown as chosen, unless it has a group', () => {
    expect(featureRows(ids, stats, [list('f:opener', 'a#one')], choices)).toEqual([
      'f:opener',
      'f:kept',
      'f:loose',
      'f:deeper',
    ]);
  });

  it('counts the picks of a changeable choice without a visible feature as shown, but not of a fixed one', () => {
    expect(featureRows(ids, stats, [list(null, 'create#free', true)], choices)).not.toContain('f:loose');
    expect(featureRows(ids, stats, [list(null, 'create#free')], choices)).toContain('f:loose');
  });

  it('keeps the picks of a fixed choice whose feature is itself only shown as chosen', () => {
    const lists = [list('f:opener', 'a#one'), list('f:picked', 'f:picked#nested')];

    expect(featureRows(ids, stats, lists, choices)).toContain('f:deeper');
  });
});
