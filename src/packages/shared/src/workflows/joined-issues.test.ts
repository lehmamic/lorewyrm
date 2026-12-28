import { describe, expect, it } from 'vitest';

import type { OfferedChoice } from '../features/offered-choices';
import { listKeysOf, onePerList } from './joined-issues';

const step = { id: 'songs', kind: 'choices' as const, label: { en: 'Songs' } };
const tunes = (id: string, list?: string): OfferedChoice => ({
  key: `demo:class:keeper#${id}`,
  step,
  choice: { id, type: 'pick', count: 1, list },
});
const listKeys = listKeysOf([tunes('early', 'tunes'), tunes('late', 'tunes'), tunes('other')]);
const issue = (id: string, message = 'Choose one.') => ({
  code: 'missing',
  choice: `demo:class:keeper#${id}`,
  message,
});

describe('the issues of a joined list', () => {
  it('counts the list once and keeps every other choice', () => {
    const found = onePerList([issue('early'), issue('late'), issue('other')], listKeys);

    expect(found).toEqual([issue('early'), issue('other')]);
  });

  it('keeps what differs between the choices of the list', () => {
    const found = onePerList([issue('early'), issue('late', 'Choose a late one.')], listKeys);

    expect(found).toEqual([issue('early', 'Choose one. Choose a late one.')]);
  });
});
