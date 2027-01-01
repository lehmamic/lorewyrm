import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { CharacterDraft, PluginBundle } from '@lorewyrm/plugin-api';

import { Locale } from '../../i18n/locale';
import { campaignFixture, type CharacterFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { type EntryFixture, entryFixture } from '../../test/compendium-fixtures';
import { findDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const path = '/campaigns/campaign-1/characters/character-1';
const watch = testBundleWithPackEntries('cinder-watch');
const secondWind = 'cinder-watch:feature:second-wind';
const drills = 'cinder-watch:calling:warden#drills';
const warden: CharacterDraft = {
  systemId: 'cinder-watch',
  level: 2,
  values: { might: 2, quickness: 1 },
  choices: {
    [drills]: { entries: ['cinder-watch:tool:fire-hook', 'cinder-watch:tool:sling'] },
    'cinder-watch:calling:warden#trade': { entries: ['cinder-watch:feature:knot-lore'] },
  },
  entries: [{ id: 'cinder-watch:calling:warden' }],
};

type SetUp = {
  character?: Partial<CharacterFixture>;
  draft?: CharacterDraft;
  search?: string;
  locale?: Locale;
  bundle?: PluginBundle;
  compendium?: EntryFixture[];
};

function setUp({ character, draft = warden, search = '?tab=gifts', locale, bundle = watch, compendium }: SetUp = {}) {
  const rulePlugin = rulePluginFixture(bundle);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(draft),
      draft: null,
      play: '{}',
      ruleSystem: { __typename: 'RuleSystem', id: 'cinder-watch', name: 'Cinder Watch' },
      rulePlugin,
      ...character,
    }),
  ];
  const { onMutation } = createCharacterMutations(characters, draft, rulePlugin);
  renderApp({
    path: `${path}${search}`,
    locale,
    createPluginHost: () => createTestPluginHost([bundle]),
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          ruleSystem: { __typename: 'RuleSystem', id: 'cinder-watch', name: 'Cinder Watch' },
          rulePlugin,
          characters,
        }),
      ],
      compendium,
      onMutation,
    }),
  });
  return userEvent.setup();
}

const chosen = 'Chosen: Fire hook, Ember sling.';
const feature = (name: string) => screen.findByRole('listitem', { name });
const uses = async (name: string) => (await screen.findAllByRole('group', { name: new RegExp(`^${name}:`) }))[0]!;

describe('what a character chose at uses and feature rows', () => {
  it('stands in the row of the feature, and its link opens exactly that entry', async () => {
    const user = setUp();
    const row = await feature('Second wind');

    expect(row).toHaveTextContent(chosen);
    // Why: the details suspend, and React drops the retry when the click is not in an awaited act.
    await act(() => user.click(within(row).getByRole('button', { name: 'Ember sling' })));

    expect(await findDetails('Ember sling')).toBeInTheDocument();
  });

  it('stands at the use in the list of resources, with pips and with a counter', async () => {
    setUp({ search: '' });

    const pips = await uses('Signal flares');
    expect(pips).toHaveTextContent(`Signal flares3 of 3 left · Breather: 1 · Night's rest: all${chosen}`);
    expect(within(pips).getByRole('button', { name: 'Fire hook' })).toBeInTheDocument();
    expect(screen.getAllByRole('spinbutton', { name: 'Sparks left' })[0]).toBeInTheDocument();
    expect(screen.getAllByText(/^Sparks/, { selector: 'p' })[0]!.parentElement).toHaveTextContent(chosen);
  });

  it('stands at the use of an action', async () => {
    setUp({ search: '?tab=deeds' });

    expect(await screen.findByRole('listitem', { name: 'Kindle' })).toHaveTextContent(`Sparks · 12 of 12 left`);
    expect(screen.getByRole('listitem', { name: 'Kindle' })).toHaveTextContent(chosen);
  });

  it('is written in the language of the reader', async () => {
    setUp({ locale: Locale.German });

    expect(await feature('Zweiter Atem')).toHaveTextContent('Gewählt: Feuerhaken, Glutschleuder.');
  });

  it('says that nothing is chosen', async () => {
    const { [drills]: _, ...choices } = warden.choices;
    setUp({ draft: { ...warden, choices } });

    expect(await feature('Second wind')).toHaveTextContent('Nothing chosen yet.');
  });

  it('adds nothing to a row without a note', async () => {
    setUp();
    await feature('Second wind');

    expect(await feature('Roof sense')).not.toHaveTextContent(/Chosen|Nothing chosen yet/);
  });

  it('is hidden in the row when the book of the entry is closed', async () => {
    const locked = entryFixture({
      id: secondWind,
      systemId: 'cinder-watch',
      type: 'feature',
      name: 'Second wind',
      restricted: true,
      data: null,
    });
    setUp({ compendium: [locked] });

    const row = await feature('Second wind');
    await waitFor(() => expect(row).toHaveTextContent('Book not available'));
    expect(row).not.toHaveTextContent('Chosen');
  });

  it('stands at the stored uses while the rules cannot run', async () => {
    const note = { en: 'Chosen: [Fire hook](entry:cinder-watch:tool:fire-hook).' };
    const stats = JSON.stringify({ values: {}, resources: { sparks: { max: 2, note } } });
    const calculation = { __typename: 'CharacterCalculation' as const, pluginVersion: '1.0.0', stats, rolls: '[]' };
    setUp({ character: { rulePlugin: null, rulePluginNeedsClientUpdate: true, calculation } });

    expect(await screen.findByText('2 of 2 · Chosen: Fire hook.')).toBeInTheDocument();
  });

  it('draws each of more than five marks of an action as a link to its entry', async () => {
    const user = setUp({ search: '?tab=deeds' });
    const kindle = await screen.findByRole('listitem', { name: 'Kindle' });

    for (const mark of ['Hooked', 'Two-handed', 'Alarm call', 'Roof hatchet']) {
      expect(within(kindle).getByRole('button', { name: mark })).toBeInTheDocument();
    }
    for (const markAndNote of ['Fire hook', 'Ember sling']) {
      expect(within(kindle).getAllByRole('button', { name: markAndNote })).toHaveLength(2);
    }
    await act(() => user.click(within(kindle).getByRole('button', { name: 'Hooked' })));

    expect(await findDetails('Hooked')).toBeInTheDocument();
  });
});
