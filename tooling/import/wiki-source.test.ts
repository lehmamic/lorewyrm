import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readWiki } from './wiki-source.ts';

const seed = join(import.meta.dirname, '../../seed/wiki');
let folder: string;

function write(file: string, fields: string, content = 'Text') {
  const path = join(folder, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `---\n${fields}\n---\n\n${content}\n`);
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'wiki-source-'));
});

afterEach(() => {
  rmSync(folder, { recursive: true });
});

describe('readWiki', () => {
  it('reads the seed with the parent from the folder', () => {
    const wiki = readWiki(seed);

    expect(wiki.title).toBe('Thalmere');
    expect(Object.fromEntries(wiki.articles.map((article) => [article.key, article.parentKey]))).toEqual({
      'world/index': null,
      'world/glossary': null,
      'world/lamplight': null,
      'world/coast/index': null,
      'world/coast/port-ember': 'world/coast/index',
      'world/coast/harbour/ember-pier': 'world/coast/index',
      'world/order/index': null,
      'world/order/mira-voss': 'world/order/index',
    });
  });

  it('gives a nested index the article of the folder above', () => {
    write('a/index.md', 'title: A\ncategory: country');
    write('a/b/index.md', 'title: B\ncategory: geography');
    write('a/b/c/index.md', 'title: C\ncategory: settlement');

    expect(readWiki(folder).articles.map((article) => [article.name, article.parentKey])).toEqual([
      ['C', 'world/a/b/index'],
      ['B', 'world/a/index'],
      ['A', null],
    ]);
  });

  it('maps category, status, summary and seat', () => {
    const articles = new Map(readWiki(seed).articles.map((article) => [article.key, article]));

    expect(articles.get('world/index')).toMatchObject({ category: 'GENERAL', status: 'DRAFT' });
    expect(articles.get('world/glossary')).toMatchObject({ status: 'OUTDATED' });
    expect(articles.get('world/lamplight')).toMatchObject({ category: 'NATURAL_LAW' });
    expect(articles.get('world/order/mira-voss')).toMatchObject({ category: 'PERSON', status: 'DRAFT' });
    expect(articles.get('world/order/index')).toMatchObject({
      category: 'ORGANISATION',
      status: 'STUB',
      summary: 'Keepers of the lights along the coast.',
      references: [{ field: 'seat', targetKey: 'world/coast/port-ember' }],
    });
  });

  it('takes ready over, which players do not see', () => {
    write('a.md', 'title: A\ncategory: myth\nstatus: ready');

    expect(readWiki(folder).articles[0]).toMatchObject({ status: 'READY' });
  });

  it('never takes canon or published over and says so once', () => {
    write('a.md', 'title: A\ncategory: generic\nstatus: canon');
    write('b.md', 'title: B\ncategory: generic\nstatus: published');
    write('c.md', 'title: C\ncategory: generic\nstatus: stub');

    const { articles, warnings } = readWiki(folder);

    expect(articles.map(({ status }) => status)).toEqual(['DRAFT', 'DRAFT', 'STUB']);
    expect(warnings).toEqual([expect.stringMatching(/^2 articles are canon or published in the source\./)]);
  });

  it('reads aliases as a list or a single name and leaves a missing field out', () => {
    write('a.md', 'title: A\ncategory: general\naliases: [" One ", Two, One, ""]');
    write('b.md', 'title: B\ncategory: general\naliases: Only');
    write('c.md', 'title: C\ncategory: general');
    write('d.md', 'title: D\ncategory: general\naliases:');

    expect(readWiki(folder).articles.map(({ aliases }) => aliases)).toEqual([['One', 'Two'], ['Only'], undefined, []]);
  });

  it('tells an empty seat from one that was not found', () => {
    write('a.md', 'title: A\ncategory: military');
    write('b.md', 'title: B\ncategory: military\nseat: nowhere');
    write('c.md', 'title: C\ncategory: settlement');

    expect(readWiki(folder).articles.map((article) => article.references)).toEqual([
      [{ field: 'seat', targetKey: null }],
      [],
      [],
    ]);
  });

  it('names the fields it leaves out once and an unknown seat', () => {
    write('a.md', 'title: A\ncategory: military\nseat: nowhere\ntags: [x]');
    write('b.md', 'title: B\ncategory: report\ntags: [x]');

    expect(readWiki(folder).warnings).toEqual([
      'a.md: the seat "nowhere" was not found or is not unique.',
      'These fields have no counterpart and were left out: tags.',
    ]);
  });

  it('lists every invalid file', () => {
    write('a.md', 'title: A\ncategory: starship');
    write('b.md', 'category: generic\nstatus: secret');
    write('c.md', 'title: [');
    writeFileSync(join(folder, 'd.md'), 'No frontmatter');

    expect(() => readWiki(folder)).toThrow(
      /a\.md: the category "starship"[\s\S]*b\.md: the title[\s\S]*c\.md[\s\S]*d\.md/,
    );
  });

  it('refuses a folder without articles', () => {
    expect(() => readWiki(folder)).toThrow('contains no articles');
  });
});
