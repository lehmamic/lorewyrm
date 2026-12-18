import { describe, expect, it } from 'vitest';

import { fuzzyMatch } from './fuzzy-match';

const highlighted = (query: string, text: string) =>
  fuzzyMatch(query, text)
    ?.positions.map((position) => text[position])
    .join('');
const score = (query: string, text: string) => fuzzyMatch(query, text)!.score;

describe('fuzzyMatch', () => {
  it('finds the letters in order', () => {
    expect(fuzzyMatch('plt', 'Port Lantern')?.positions).toEqual([0, 5, 8]);
    expect(fuzzyMatch('tlp', 'Port Lantern')).toBeNull();
  });

  it('ignores spaces and case', () => {
    expect(highlighted('PORT lan', 'Port Lantern')).toBe('Port Lan');
    expect(fuzzyMatch('portlan', 'Port Lantern')).not.toBeNull();
  });

  it('matches everything with an empty query', () => {
    expect(fuzzyMatch(' ', 'Port Lantern')).toEqual({ score: 0, positions: [] });
  });

  it('prefers connected letters over the first possible ones', () => {
    expect(fuzzyMatch('port', 'Captain of the port')?.positions).toEqual([15, 16, 17, 18]);
  });

  it('ranks prefix before word start before the middle of a word', () => {
    expect(score('lan', 'Lantern')).toBeGreaterThan(score('lan', 'Port Lantern'));
    expect(score('lan', 'Port Lantern')).toBeGreaterThan(score('lan', 'Atlantis'));
    expect(score('bandit', 'Bandit')).toBeGreaterThan(score('bandit', 'Bandit Captain'));
  });

  it('ignores diacritics and keeps the highlighted positions', () => {
    expect(fuzzyMatch('konig', 'Der König')?.positions).toEqual([4, 5, 6, 7, 8]);
    expect(fuzzyMatch('könig', 'Konig')).not.toBeNull();
    expect(fuzzyMatch('tor', 'Cafe\u0301 Tor')?.positions).toEqual([6, 7, 8]);
  });
});
