import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { viewport } from '@lorewyrm/design-system';
import { replaceMarkdownEditorText } from '@lorewyrm/design-system/testing';
import type { CharacterDraft } from '@lorewyrm/plugin-api';

import type { PlayPatch } from '../../character-sheet/merge-patch';
import {
  articleFixture,
  campaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { findDetails, queryDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';
import { createUnsavedInputProbe } from '../../test/unsaved-input-probe';

const campaign = '/campaigns/campaign-1';
const ledger = testBundle('salt-ledger');
const { id: systemId } = ledger.manifest;
const hero: CharacterDraft = { systemId, level: 1, values: {}, choices: {}, entries: [] };
const entryOf = (reference: string) => `tool=details&entry=${encodeURIComponent(reference)}`;
const aria = entryOf('character:character-1');
const bram = entryOf('character:character-2');
const port = entryOf('article:port');

function setUp(path: string, overrides: Partial<CharacterFixture> = {}) {
  const ruleSystem = { __typename: 'RuleSystem' as const, id: systemId, name: 'Rules' };
  const rulePlugin = rulePluginFixture(ledger);
  const character = (id: string, name: string) =>
    characterFixture({
      id,
      name,
      status: 'ACTIVE',
      state: JSON.stringify(hero),
      draft: null,
      ruleSystem,
      rulePlugin,
      ...overrides,
    });
  const characters = [character('character-1', 'Aria'), character('character-2', 'Bram')];
  const { onMutation, calls } = createCharacterMutations(characters, hero, rulePlugin);
  const { probe, hasUnsavedInput } = createUnsavedInputProbe();
  const app = renderApp({
    shellExtension: probe,
    path,
    createPluginHost: () =>
      createTestPluginHost({
        deriveStats: () => Promise.resolve({ values: { grit: 2 } }),
        describeRolls: () => Promise.resolve([]),
      }),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ ruleSystem, rulePlugin, characters })],
      articles: [articleFixture({ id: 'port', name: 'Port Lantern', content: 'Fish.' })],
      onMutation,
    }),
  });
  const patches = () =>
    calls
      .filter(({ name }) => name === 'changeCharacterPlay')
      .map(({ input }) => JSON.parse(input.patch!) as PlayPatch);
  const go = (search: string) => act(() => app.router.navigate(`${campaign}?${search}`));

  return { ...app, user: userEvent.setup(), go, patches, hasUnsavedInput };
}

async function startNote(panel: HTMLElement, user: ReturnType<typeof userEvent.setup>) {
  await user.click(await within(panel).findByRole('tab', { name: 'Jottings' }));
  await user.click(await within(panel).findByRole('button', { name: 'Add Debtors' }));
  await replaceMarkdownEditorText(await within(panel).findByRole('textbox', { name: 'Debtors' }), 'Vex owes salt');
}

afterEach(() => vi.restoreAllMocks());

describe('The sheets of characters in the details panel', () => {
  it('changes the character like its page', async () => {
    const { user, patches, hasUnsavedInput } = setUp(`${campaign}?${aria}`);
    const panel = await findDetails('Aria');

    await startNote(panel, user);
    expect(hasUnsavedInput()).toBe(true);
    await user.click(within(panel).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(patches()).toEqual([{ noteGroups: { debtors: 'Vex owes salt' } }]));
    await waitFor(() => expect(hasUnsavedInput()).toBe(false));
  });

  it.each([{ viewerCanEdit: false }, { status: 'DEAD' }])('is read only for %o', async (overrides) => {
    const { user } = setUp(`${campaign}?${aria}`, overrides);
    const panel = await findDetails('Aria');

    await user.click(await within(panel).findByRole('tab', { name: 'Accounts' }));

    expect(within(panel).queryByRole('button', { name: /^(Add|Change) / })).not.toBeInTheDocument();
  });

  it('shows the sheet beside the page of the same character', async () => {
    setUp(`${campaign}/characters/character-1?${aria}`);

    const panel = await findDetails('Aria');

    expect(await within(panel).findByRole('tab', { name: 'Jottings' })).toBeVisible();
    expect(await screen.findByRole('heading', { level: 1, name: 'Aria' })).toBeVisible();
  });

  it('keeps an open note while another detail is shown and while the panel is closed', async () => {
    const { user, go, hasUnsavedInput } = setUp(`${campaign}?${aria}`);
    const panel = await findDetails('Aria');
    await startNote(panel, user);

    for (const [search, name] of [
      [bram, 'Bram'],
      [port, 'Port Lantern'],
    ] as const) {
      await go(search);
      await findDetails(name);
      expect(screen.queryByRole('textbox', { name: 'Debtors' })).not.toBeInTheDocument();
      expect(hasUnsavedInput()).toBe(true);
    }
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(queryDetails()).not.toBeInTheDocument());
    expect(hasUnsavedInput()).toBe(true);

    await go(aria);
    expect(within(await findDetails('Aria')).getByRole('textbox', { name: 'Debtors' })).toHaveTextContent(
      'Vex owes salt',
    );
  });

  it('keeps an open note while the sheet from below is closed on a phone', async () => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({ ...real(query), matches: [viewport.phone, viewport.belowLaptop].includes(query) }) as MediaQueryList,
    );
    const { user, go, hasUnsavedInput } = setUp(`${campaign}?${aria}`);
    const dialog = await screen.findByRole('dialog', { name: 'Details' });
    await startNote(dialog, user);

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(hasUnsavedInput()).toBe(true);

    await go(aria);
    expect(
      within(await screen.findByRole('dialog', { name: 'Details' })).getByRole('textbox', { name: 'Debtors' }),
    ).toHaveTextContent('Vex owes salt');
  });

  it('shows the sheet beside the page of the same character', async () => {
    setUp(`${campaign}/characters/character-1?tab=jottings&${aria}`);
    const panel = await findDetails('Aria');

    expect(await within(panel).findByRole('tab', { name: 'Jottings' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument();
    expect(await screen.findAllByRole('button', { name: 'Add Debtors' })).toHaveLength(1);
  });
});
