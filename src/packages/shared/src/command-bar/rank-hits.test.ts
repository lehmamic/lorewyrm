import { describe, expect, it } from 'vitest';

import { rankHits } from './rank-hits';

const hit = (title: string, group = 'world', extra: { description?: string; isMatchedBySource?: boolean } = {}) => ({
  key: title,
  title,
  group,
  ...extra,
});

describe('rankHits', () => {
  it('shows at most five hits per group in their order and counts them all', () => {
    const groups = rankHits(
      ['a', 'b', 'c', 'd', 'e', 'f'].map((title) => hit(title)),
      '',
      [],
      new Map([['world', 40]]),
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].total).toBe(46);
    expect(groups[0].hits.map(({ title }) => title)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('orders the groups by their best hit', () => {
    const groups = rankHits([hit('Atlantis', 'world'), hit('Lantern', 'compendium')], 'lan', []);

    expect(groups.map(({ group }) => group)).toEqual(['compendium', 'world']);
  });

  it('gives recent hits a bonus', () => {
    const candidates = [hit('Lantern A'), hit('Lantern B')];

    expect(rankHits(candidates, 'lantern', ['Lantern B'])[0].hits[0].title).toBe('Lantern B');
  });

  it('finds a part of the description from three letters on', () => {
    const candidates = [hit('Mira', 'world', { description: 'Settlement' })];

    expect(rankHits(candidates, 'settle', [])).toHaveLength(1);
    expect(rankHits(candidates, 'se', [])).toHaveLength(0);
  });

  it('keeps hits the source matched by something else than the title, behind the others', () => {
    const groups = rankHits([hit('Bandit', 'world', { isMatchedBySource: true }), hit('Räuberhöhle')], 'räuber', []);

    expect(groups[0].hits.map(({ title }) => title)).toEqual(['Räuberhöhle', 'Bandit']);
  });
});
