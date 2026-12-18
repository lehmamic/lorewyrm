import { beforeEach, describe, expect, it } from 'vitest';

import { createTestPlatform } from '../test/test-platform';
import { commandKey, maxStoredRecents, readRecentCommands, recentStorageKey, rememberCommand } from './recent-commands';

const { storage } = createTestPlatform();
const article = (id: string) => ({ commandId: 'article.open', parameters: { articleId: id }, title: `Article ${id}` });
const titles = (user = 'mira') => readRecentCommands(storage, user).map(({ title }) => title);

describe('recent commands', () => {
  beforeEach(() => window.localStorage.clear());

  it('puts the latest first and keeps each once', () => {
    rememberCommand(storage, 'mira', article('1'));
    rememberCommand(storage, 'mira', article('2'));
    rememberCommand(storage, 'mira', article('1'));

    expect(titles()).toEqual(['Article 1', 'Article 2']);
  });

  it('keeps a limited number', () => {
    for (let index = 0; index < maxStoredRecents + 5; index += 1) {
      rememberCommand(storage, 'mira', article(String(index)));
    }

    expect(titles()).toHaveLength(maxStoredRecents);
  });

  it('keeps the users apart', () => {
    rememberCommand(storage, 'mira', article('1'));

    expect(titles('eve')).toEqual([]);
  });

  it.each(['{', '{}', '[1, null, {"commandId": 1}]'])('ignores the broken value %s', (value) => {
    storage.set(recentStorageKey('mira'), value);

    expect(titles()).toEqual([]);
  });

  it('builds the same key for the same parameters in any order', () => {
    expect(commandKey('x', { a: '1', b: '2' })).toBe(commandKey('x', { b: '2', a: '1' }));
    expect(commandKey('x', {})).toBe('x');
  });
});
