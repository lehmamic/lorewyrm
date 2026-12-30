import { entryFixture } from './compendium-fixtures';
import { testBundle, testEntries } from './test-plugin-host';

const { pack } = testBundle('rope-warden');

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : ((value as { en?: string } | undefined)?.en ?? '');
}

// The invented hazards of the fixture plugin, as the server reads them
export const ropeEntries = testEntries('rope-warden')
  .filter(({ type }) => ['beast', 'snare', 'war-engine', 'weather', 'rope'].includes(type))
  .map((entry) =>
    entryFixture({
      id: entry.id,
      type: entry.type,
      name: textOf(entry.name),
      description: textOf(entry.description),
      data: entry.data ? JSON.stringify(entry.data) : null,
      rolls: entry.rolls ? JSON.stringify(entry.rolls) : null,
      view: pack.entryViews?.[entry.type] ? JSON.stringify(pack.entryViews[entry.type]) : null,
      facets: [],
      sources: [{ __typename: 'CompendiumEntrySource', source: 'rope-warden-srd', kind: 'srd', page: null }],
    }),
  );
