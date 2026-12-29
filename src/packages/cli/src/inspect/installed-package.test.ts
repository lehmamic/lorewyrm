import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ContentPackManifest, Entry } from '@lorewyrm/plugin-api';

import { copyOfMausritter, entry, writePack } from '../test/fixtures.ts';
import { comparePackages } from './compare-packages.ts';
import type { InspectedPackage } from './inspected-package.ts';
import { compareWithInstalled, installedTarget } from './installed-package.ts';
import { readPackage } from './read-package.ts';

const environment = { LOREWYRM_PUBLISHER_SECRET: 'secret' };
const bookSource: Partial<ContentPackManifest> = {
  sources: [{ id: 'free', kind: 'book', name: { en: 'Invented Handbook' }, license: 'proprietary' }],
};

type Served = Record<string, unknown>;

function served(source: Entry, language: string, changes: Served = {}): Served {
  const texts = (text: unknown) => text as Record<string, string>;
  const isTranslated = Boolean(texts(source.description)[language]);
  const used = isTranslated ? language : 'en';
  const summaryLanguage = source.summary && (texts(source.summary)[language] ? language : 'en');
  return {
    id: source.id,
    type: source.type,
    packId: 'invented',
    name: texts(source.name)[used],
    description: texts(source.description)[used],
    language: used,
    summary: summaryLanguage ? texts(source.summary)[summaryLanguage] : null,
    summaryLanguage: summaryLanguage ?? null,
    restricted: false,
    removed: false,
    sources: [{ source: 'free', page: null }],
    tags: [],
    schemaVersion: 1,
    data: source.data ? JSON.stringify(source.data) : null,
    ...changes,
  };
}

function stubServer({
  roles = ['administrator'],
  host,
  pages = () => [[]],
  plugin,
}: {
  roles?: string[];
  host: object;
  pages?: (locale: string) => Served[][];
  plugin?: object;
}) {
  const token = ['h', Buffer.from(JSON.stringify({ realm_access: { roles } })).toString('base64url'), 's'].join('.');
  const answer = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)));
  const fetchMock = vi.fn((input: string | URL | Request, init?: RequestInit) => {
    const { pathname, origin } = new URL(input instanceof Request ? input.url : input);
    if (pathname.endsWith('/openid-configuration')) {
      const issuer = 'https://auth.lehmamic.ch/realms/lorewyrm';
      return answer({ issuer, authorization_endpoint: `${issuer}/auth`, token_endpoint: `${origin}/token` });
    }
    if (pathname === '/token') {
      return answer({ access_token: token, expires_in: 300 });
    }
    if (pathname === '/api/plugin-host') {
      return answer(host);
    }
    const { query, variables } = JSON.parse(init!.body as string) as {
      query: string;
      variables: { locale: string; after: string | null };
    };
    if (query.includes('rulePlugin')) {
      return answer({ data: { rulePlugin: plugin } });
    }
    const all = pages(variables.locale);
    const index = Number(variables.after ?? 0);
    return answer({
      data: {
        compendiumEntries: {
          nodes: all[index],
          pageInfo: { hasNextPage: index + 1 < all.length, endCursor: String(index + 1) },
        },
      },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const packHost = { plugins: [], packs: [{ id: 'invented', systemId: 'test', version: '1.0.0' }] };

async function compared(inspected: InspectedPackage, version?: string) {
  const { before, after, label, notes } = await compareWithInstalled(
    inspected,
    { target: 'production', version },
    environment,
  );
  return comparePackages(before, after, label, notes);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('installedTarget', () => {
  it('knows the servers and leaves paths alone', () => {
    expect(installedTarget('production@1.2.0')).toEqual({ target: 'production', version: '1.2.0' });
    expect(installedTarget('local')).toEqual({ target: 'local', version: undefined });
    expect(installedTarget('./local')).toBeNull();
  });
});

describe('compareWithInstalled', () => {
  const light = entry('test:spell:light', { data: { level: 1 } });
  const dark = entry('test:spell:dark', { description: { en: 'Text.' }, name: { en: 'dark' }, untranslated: ['de'] });

  it('reads every page in every language and finds no difference in the same pack', async () => {
    const inspected = await readPackage(writePack([light, dark]));
    const other = served(light, 'en', { id: 'test:spell:foreign', packId: 'other' });
    stubServer({ host: packHost, pages: (locale) => [[served(light, locale), other], [served(dark, locale)]] });

    expect(await compared(inspected)).toMatchObject({ added: [], removed: [], changed: [], unchanged: 2 });
    expect((await compared(inspected)).notes).toContain(
      'Only the languages of the inspected package are compared (en, de), others on the server are not.',
    );
  });

  it('finds what differs on the server', async () => {
    const inspected = await readPackage(writePack([light, entry('test:spell:dark')]));
    const gone = entry('test:spell:gone');
    stubServer({
      host: packHost,
      pages: (locale) => [
        [
          served(light, locale, { data: '{"level":2}', ...(locale === 'en' ? { summary: 'Older.' } : {}) }),
          served(dark, locale),
          served(gone, locale),
        ],
      ],
    });

    expect(await compared(inspected)).toMatchObject({
      base: { label: 'production, invented 1.0.0' },
      added: [],
      removed: [{ id: 'test:spell:gone' }],
      changed: [
        { id: 'test:spell:light', fields: ['data.level', 'summary.en'] },
        { id: 'test:spell:dark', fields: ['name.de', 'description.de'] },
      ],
    });
  });

  it('leaves out what the server took from the SRD', async () => {
    const book = entry('test:spell:dark', {
      name: { en: 'dark' },
      description: { en: 'Text.' },
      summary: undefined,
      untranslated: ['de'],
      data: { level: 1, areas: [] },
    });
    const inspected = await readPackage(writePack([book]));
    const srd = {
      summary: 'Open.',
      data: '{"level":1,"school":"glow","areas":["cone"]}',
      choices: '[{"id":"hue"}]',
      tags: ['light'],
    };
    const parts = [
      'name.de',
      'description.de',
      'summary.en',
      'summary.de',
      'data.school',
      'data.areas',
      'choices',
      'tags',
    ];
    const page = (locale: string, changes: Served = {}) => [
      [
        served(book, locale, {
          ...srd,
          ...(locale === 'de' ? { name: 'dunkel', description: 'Offener Text.', language: 'de' } : {}),
          summaryLanguage: locale,
          completion: { parts },
          ...changes,
        }),
      ],
    ];

    stubServer({ host: packHost, pages: (locale) => page(locale) });
    expect(await compared(inspected)).toMatchObject({ added: [], removed: [], changed: [], unchanged: 1 });

    stubServer({ host: packHost, pages: (locale) => page(locale, { data: '{"level":2,"school":"glow"}' }) });
    expect((await compared(inspected)).changed).toMatchObject([{ id: 'test:spell:dark', fields: ['data.level'] }]);
  });

  it('compares a plugin with its highest stable or the wanted version', async () => {
    const inspected = await readPackage(copyOfMausritter());
    const pack = { ...inspected.plugin!.pack, entries: inspected.plugin!.pack.entries.slice(1) };
    const versions = ['0.9.0', '0.10.0', '0.11.0-dev.1'].map((version) => ({ systemId: 'mausritter', version }));
    const manifest = JSON.stringify({ id: 'mausritter', languages: ['en', 'de'] });
    stubServer({ host: { plugins: versions }, plugin: { manifest, pack: JSON.stringify(pack) } });

    expect(await compared(inspected)).toMatchObject({
      base: { version: '0.10.0' },
      added: [{ id: inspected.plugin!.pack.entries[0]!.id }],
      changed: [],
    });
    expect((await compared(inspected, '0.9.0')).base.version).toBe('0.9.0');
    await expect(compared(inspected, '2.0.0')).rejects.toThrow('mausritter 2.0.0 is not installed on production');
  });

  it('says which version or role is missing', async () => {
    const free = await readPackage(writePack([light]));
    const book = await readPackage(writePack([light], { manifest: bookSource }));

    stubServer({ host: packHost });
    await expect(compared(free, '2.0.0')).rejects.toThrow('has only version 1.0.0');
    stubServer({ host: { plugins: [], packs: [] } });
    await expect(compared(free)).rejects.toThrow('is not installed on production');
    stubServer({ host: { plugins: [] } });
    await expect(compared(free)).rejects.toThrow('may not list the content packs');
    const fetchMock = stubServer({ host: packHost, roles: ['package-publisher'] });
    await expect(compared(book)).rejects.toThrow('Only accounts with the realm role "administrator"');
    expect(fetchMock.mock.calls.some(([url]) => String(url as URL).includes('plugin-host'))).toBe(false);
    stubServer({ host: packHost, pages: (locale) => [[served(light, locale, { restricted: true })]] });
    await expect(compared(book)).rejects.toThrow('may not read every entry');
  });
});
