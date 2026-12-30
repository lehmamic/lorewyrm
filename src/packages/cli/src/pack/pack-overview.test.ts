import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import type { ContentPackManifest, ContentSource, Entry, PluginPack } from '@lorewyrm/plugin-api';

import { packOverview } from './pack-overview.ts';

type OverviewCase = {
  name: string;
  entries: Entry[];
  srd: Entry[];
  plugin: Pick<PluginPack, 'entries' | 'workflows'>;
  expected: object;
};

const cases = JSON.parse(
  readFileSync(new URL('../../../plugin-api/fixtures/pack-overview-cases.json', import.meta.url), 'utf8'),
) as OverviewCase[];

const source = (id: string, kind: ContentSource['kind']): ContentSource => ({
  id,
  kind,
  name: { en: id },
  license: 'invented',
});

const manifest: ContentPackManifest = {
  id: 'field-guide',
  system: 'dnd-2024',
  version: '1.0.0',
  schemaVersion: 1,
  originalLanguage: 'en',
  languages: ['en'],
  sources: [source('field-guide', 'book'), source('atlas', 'book'), source('open-rules', 'srd')],
};

describe('packOverview', () => {
  it.each(cases)('$name', ({ entries, srd, plugin, expected }) => {
    expect(packOverview({ manifest, entries }, { pack: plugin, srd })).toEqual(expected);
  });
});
