import { vi } from 'vitest';

import type { Locale } from '../i18n/locale';
import { bookFixture, createFixtureApi, type FixtureApiOptions } from './api-fixtures';
import { renderApp } from './render-app';

export const sourceFixture = (bookId = 'dnd-2024:sample-book', name = 'Sample Handbook') => ({
  __typename: 'ContentPackSource',
  bookId,
  name,
});

export const packFixture = (overrides: Record<string, unknown> = {}) => ({
  __typename: 'ContentPack',
  id: 'pack-core',
  packId: 'dnd-2024-core',
  systemId: 'dnd-2024',
  ruleSystemName: 'D&D 2024',
  version: '1.0.0',
  languages: ['en', 'de'],
  importedAt: '2026-12-01T08:00:00Z',
  sources: [sourceFixture()],
  entryCount: 5,
  types: [] as { __typename: 'CompendiumType'; type: string; count: number; typeDefinition: string | null }[],
  isFromPlugin: false,
  retiredAt: null as string | null,
  cleanedUpAt: null as string | null,
  ...overrides,
});

export const pluginVersionFixture = (overrides: Record<string, unknown> = {}) => ({
  __typename: 'RulePluginVersion',
  pluginId: 'dnd-2024@1.1.0',
  systemId: 'dnd-2024',
  ruleSystemName: 'D&D 2024',
  version: '1.1.0',
  api: '1.4',
  languages: ['en', 'de'],
  license: 'CC-BY-4.0',
  installedAt: '2026-11-20T10:00:00Z',
  isActive: true,
  superseded: null as string | null,
  keptForStudio: null as string | null,
  ...overrides,
});

export const retiredAt = '2026-12-22T09:00:00Z';
export const retireMutation = 'useRetireContentPackMutation';
export const restoreMutation = 'useRestoreContentPackMutation';

type ExtensionsOptions = FixtureApiOptions & {
  path?: string;
  locale?: Locale;
  packs?: ReturnType<typeof packFixture>[];
  plugins?: ReturnType<typeof pluginVersionFixture>[];
};

export function renderExtensions({
  path = '/admin/extensions',
  locale,
  packs = [packFixture()],
  plugins = [pluginVersionFixture()],
  ...options
}: ExtensionsOptions = {}) {
  const state = {
    packs,
    preview: { entryCount: 3, chapterCount: 1 } as { entryCount: number; chapterCount: number } | Error,
    refusal: null as string | null,
  };
  const onMutation = vi.fn((name: string, variables: Record<string, unknown>) => {
    const field = name === retireMutation ? 'retireContentPack' : 'restoreContentPack';
    if (state.refusal) {
      return {
        [field]: {
          contentPack: null,
          errors: [{ __typename: 'ValidationError', __isError: 'ValidationError', message: state.refusal }],
        },
      };
    }
    state.packs = state.packs.map((candidate) =>
      candidate.id === variables.id
        ? { ...candidate, retiredAt: name === retireMutation ? retiredAt : null }
        : candidate,
    );
    const changed = state.packs.find((candidate) => candidate.id === variables.id);
    return { [field]: { contentPack: changed, errors: null } };
  });
  const answer = createFixtureApi({
    isAdministrator: true,
    books: [bookFixture({ id: 'dnd-2024:sample-book', name: 'Sample Handbook' })],
    onQuery: (name) => {
      if (name !== 'retireContentPackDialogQuery') {
        return { contentPacks: state.packs, rulePluginVersions: plugins };
      }
      if (state.preview instanceof Error) {
        throw state.preview;
      }
      return { contentPackRetirement: { __typename: 'ContentPackRetirement', ...state.preview } };
    },
    onMutation,
    ...options,
  });

  return { ...renderApp({ path, locale, fetchGraphQL: answer }), state, onMutation };
}
