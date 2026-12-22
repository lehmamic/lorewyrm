import { describe, expect, it } from 'vitest';

import {
  choiceParameter,
  type Facets,
  facetsParameter,
  maximumPage,
  optionalParameter,
  pageParameter,
  textParameter,
} from './url-parameter';
import { changeUrlState, readUrlState, type UrlSchema, urlSearchOf } from './url-schema';

type State = { search: string; world: string | null; tab: 'a' | 'b'; page: number; facets: Facets };

const schema: UrlSchema<State> = {
  search: textParameter('q'),
  world: optionalParameter('world'),
  tab: choiceParameter('tab', ['a', 'b'], 'a'),
  page: pageParameter(),
  facets: facetsParameter('f.'),
};
const defaults: State = { search: '', world: null, tab: 'a', page: 1, facets: [] };
const read = (search: string) => readUrlState(schema, new URLSearchParams(search));
const change = (search: string, changes: Partial<State>) =>
  changeUrlState(schema, new URLSearchParams(search), changes).toString();

describe('url schema', () => {
  it('reads every value', () => {
    expect(read('?q=+toad&world=w1&tab=b&page=3&f.level=1&f.level=2&f.empty=')).toEqual({
      search: 'toad',
      world: 'w1',
      tab: 'b',
      page: 3,
      facets: [{ key: 'level', values: ['1', '2'] }],
    });
  });

  it.each(['', '?tab=nothing', '?page=0', '?page=-1', '?page=1.5', '?page=abc', '?page=1e3', '?page=51', '?world='])(
    'falls back to the defaults for "%s"',
    (search) => {
      expect(read(search)).toEqual(defaults);
    },
  );

  it('omits defaults and keeps unknown parameters', () => {
    expect(change('x=1&q=toad&world=w1&tab=b&page=2&f.level=1', defaults)).toBe('x=1');
    expect(change('x=1', { search: ' toad ', tab: 'b' })).toBe('x=1&q=toad&tab=b');
  });

  it('drops the page with every other change, but not without a change', () => {
    expect(change('q=toad&page=3', { tab: 'b' })).toBe('q=toad&tab=b');
    expect(change('q=toad&page=3', { search: 'toad' })).toBe('q=toad&page=3');
    expect(change('q=toad&page=3', { page: 4 })).toBe('q=toad&page=4');
    expect(change('', { page: maximumPage + 1 })).toBe(`page=${maximumPage}`);
  });

  it('writes the values of a facet', () => {
    expect(change('f.old=1&f.level=1', { facets: [{ key: 'level', values: ['2', '3'] }] })).toBe('f.level=2&f.level=3');
  });

  it('creates a search for a link', () => {
    expect(urlSearchOf(schema, { search: 'cave toad', tab: 'a' })).toBe('q=cave+toad');
  });
});
