import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, Entry, PluginBundle } from '@lorewyrm/plugin-api';

import { campaignFixture, characterCampaignFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { findDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

type Fixture = 'cinder-watch' | 'tidewardens';

const descriptions: Record<string, string> = {
  'cinder-watch:tool:hatchet': 'Short and heavy, kept beside the Fire hook.',
  'cinder-watch:tool:fire-hook': 'A long pole that pulls burning thatch from a roof.',
  'cinder-watch:feature:knot-lore': 'Sworn to the [Ember sling](entry:cinder-watch:tool:sling).',
  'tidewardens:folk:reedfolk': 'Born on the water.',
};

function bundleOf(id: Fixture): PluginBundle {
  const found = testBundle(id);
  const entries = found.pack.entries.map((entry): Entry => {
    const text = descriptions[entry.id];
    return text ? { ...entry, description: { en: text } } : entry;
  });
  const sections = found.pack.sheet!.sections.map((section) => {
    if (section.id === 'deeds') {
      const attacks = { id: 'attacks', widget: 'attacks' as const, bind: 'rolls', label: { en: 'Attacks' } };
      return { ...section, fields: [...section.fields, attacks] };
    }
    return section.id === 'bearing' ? { ...section, description: { en: 'Where the Salt Road led you.' } } : section;
  });
  return { ...found, pack: { ...found.pack, entries, sheet: { ...found.pack.sheet!, sections } } };
}

const warden: CharacterDraft = {
  systemId: 'cinder-watch',
  level: 1,
  values: { might: 2, quickness: 1 },
  choices: {
    'cinder-watch:calling:warden#drills': { entries: ['cinder-watch:tool:fire-hook', 'cinder-watch:tool:sling'] },
    'create#watchword': { options: ['steady'] },
    'create#home': { options: ['tower'] },
  },
  entries: [{ id: 'cinder-watch:calling:warden' }, { id: 'cinder-watch:feature:knot-lore' }],
  play: {
    inventory: {
      hatchet: { entry: 'cinder-watch:tool:hatchet', quantity: 1 },
      own: { name: 'Lucky coin', quantity: 1 },
    },
  },
};

const tidewarden: CharacterDraft = {
  systemId: 'tidewardens',
  level: 1,
  values: { grit: 1, wits: 1, tide: 1 },
  choices: {},
  entries: [
    { id: 'tidewardens:folk:reedfolk' },
    { id: 'tidewardens:calling:lamplighter' },
    { id: 'tidewardens:path:salt-road' },
  ],
  play: { conditions: { 'tidewardens:condition:soaked': 1 } },
};

type Place = readonly [
  title: string,
  path: string,
  currentCampaign: ReturnType<typeof characterCampaignFixture> | null,
];

const places: readonly Place[] = [
  ['in a campaign', '/campaigns/campaign-1/characters/character-1', characterCampaignFixture()],
  ['without a campaign', '/characters/character-1', null],
];

type SetUpOptions = { place?: Place; system?: Fixture; path?: string };

function setUp({ place = places[1], system = 'cinder-watch', path }: SetUpOptions = {}) {
  const [, placePath, currentCampaign] = place;
  const found = bundleOf(system);
  const rulePlugin = rulePluginFixture(found);
  const ruleSystem = { __typename: 'RuleSystem', id: system, name: found.manifest.id };
  const state = system === 'cinder-watch' ? warden : tidewarden;
  const characters = [
    characterFixture({
      rulePlugin,
      ruleSystem,
      currentCampaign,
      status: 'ACTIVE',
      state: JSON.stringify(state),
      play: JSON.stringify(state.play ?? {}),
      draft: null,
    }),
  ];
  const { onMutation } = createCharacterMutations(characters, state, rulePlugin);
  const fetchGraphQL = createFixtureApi({
    campaigns: currentCampaign ? [campaignFixture({ rulePlugin, ruleSystem, characters })] : [],
    characters,
    onMutation,
    onQuery: (name) => (name === 'characterLinkIndexQuery' ? { compendiumLinkTargets: [] } : {}),
  });
  const app = renderApp({ path: path ?? placePath, fetchGraphQL, createPluginHost: () => createTestPluginHost([]) });
  const asked = (query: string) =>
    vi.mocked(fetchGraphQL).mock.calls.filter(([request]) => request.query.includes(`query ${query}(`));
  const word = currentCampaign ? 'link' : 'button';

  return { ...app, user: userEvent.setup(), asked, word };
}

const action = async (name: string) => {
  const headers = await screen.findAllByRole('rowheader', { name });
  return headers.find((header) => !header.closest('table[aria-label="Attacks"]'))!.closest('tbody')!;
};

describe.each(places)('Entry names on the sheet of a character %s', (...place) => {
  it('names actions, attacks and inventory with the card and links the texts of the plugin', async () => {
    const { user, asked, word, container } = setUp({ place });

    const hatchet = await action('Roof hatchet');
    expect(within(hatchet).getByRole('button', { name: 'Roof hatchet' })).toBeInTheDocument();
    expect(await within(hatchet).findByRole(word, { name: 'Fire hook' })).toBeInTheDocument();
    const attacks = screen.getByRole('table', { name: 'Attacks' });
    expect(within(attacks).getByRole('button', { name: 'Roof hatchet' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Details of/ })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.hover(within(hatchet).getByRole('button', { name: 'Roof hatchet' }));
    await waitFor(() => expect(asked('entrySummaryCompendiumQuery').length).toBeGreaterThan(0));
    await expectNoAxeViolations(document.body);
    await user.unhover(within(hatchet).getByRole('button', { name: 'Roof hatchet' }));

    await user.click(screen.getByRole('tab', { name: 'Kit' }));
    const equipment = await screen.findByRole('table', { name: 'Equipment' });
    expect(within(equipment).getByRole('button', { name: 'Roof hatchet' })).toBeInTheDocument();
    const own = screen.getByRole('table', { name: 'Other possessions' });
    expect(within(own).getByText('Lucky coin')).toBeInTheDocument();
    expect(within(own).queryByRole('button', { name: 'Lucky coin' })).not.toBeInTheDocument();
  });

  it('draws a written link in a text like every other link', async () => {
    const { user, word } = setUp({ place });

    await user.click(await screen.findByRole('tab', { name: 'Features' }));

    const text = (await screen.findByText(/^Sworn to the/)).closest('p')!;
    expect(within(text).getByRole(word, { name: 'Ember sling' })).toHaveAttribute('data-quiet', 'true');
  });

  it('names the entries of the header and the set conditions and links the section text', async () => {
    const { user, asked, word } = setUp({ place, system: 'tidewardens' });

    const who = await screen.findByRole('region', { name: 'Who you are' });
    expect(within(who).getByRole('button', { name: 'Reedfolk' })).toBeInTheDocument();
    expect(await within(who).findByRole(word, { name: 'Lamplighter' })).toBeInTheDocument();
    expect(within(who).getByRole(word, { name: 'Salt Road' })).toBeInTheDocument();
    const bearing = screen.getByText(/Where the/);
    expect(await within(bearing).findByRole(word, { name: 'Salt Road' })).toBeInTheDocument();

    const conditions = screen.getByRole('list', { name: 'Conditions' });
    await user.hover(within(conditions).getByRole('button', { name: /^Details of Soaked/ }));
    await waitFor(() => expect(asked('entrySummaryCompendiumQuery').length).toBeGreaterThan(0));
    const summaries = asked('entrySummaryCompendiumQuery').length;

    await user.click(screen.getByRole('button', { name: 'Change conditions' }));
    await user.hover(await screen.findByText('Chilled'));
    await waitFor(() => expect(asked('entrySummaryCompendiumQuery').length).toBeGreaterThan(summaries));
  });
});

describe('Details opened from a sheet without a campaign', () => {
  it('links the names in the description of the entry', async () => {
    const { user } = setUp();
    const hatchet = await action('Roof hatchet');

    // Why: the details suspend, and React drops the retry when the click is not in an awaited act.
    await act(() => user.click(within(hatchet).getByRole('button', { name: 'Roof hatchet' })));
    const panel = await findDetails('Roof hatchet');

    expect(await within(panel).findByRole('button', { name: 'Fire hook' })).toBeInTheDocument();
  });

  it('names the entries in the side view of a character', async () => {
    setUp({ path: '/characters/character-1?tool=details&entry=character%3Acharacter-1' });

    const panel = await screen.findByRole('complementary', { name: 'Tool: Details' });

    expect(await within(panel).findAllByRole('button', { name: 'Fire hook' })).not.toHaveLength(0);
  });
});

describe.each(places)('Changing a choice of a character %s', (...place) => {
  it('opens the details above the dialog and keeps the unsaved choice', async () => {
    const { user, word } = setUp({ place });
    await user.click(await screen.findByRole('tab', { name: 'Features' }));
    await user.click(await screen.findByRole('button', { name: 'Change Drilled tools' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change Drilled tools' });
    const hook = await within(dialog).findByRole('checkbox', { name: /Fire hook/ });
    await user.click(hook);
    expect(hook).not.toBeChecked();

    await user.click(within(dialog).getByRole('button', { name: 'More about it: Roof hatchet' }));
    const opener = within(dialog).getByRole('button', { name: 'Details of Roof hatchet' });
    await user.click(opener);
    const sheet = await screen.findByRole('dialog', { name: 'Details' });
    expect(await within(sheet).findByRole('heading', { name: 'Roof hatchet' })).toBeInTheDocument();
    expect(within(sheet).queryByRole('link', { name: 'Open' })).not.toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Back' })).toBeDisabled();

    await user.click(await within(sheet).findByRole(word, { name: 'Fire hook' }));
    expect(await within(sheet).findByRole('heading', { name: 'Fire hook' })).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Back' }));
    expect(await within(sheet).findByRole('heading', { name: 'Roof hatchet' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Details' })).not.toBeInTheDocument());
    expect(dialog).toBeInTheDocument();
    expect(hook).not.toBeChecked();
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('explains a locked option', async () => {
    const { user } = setUp({ place });
    await user.click(await screen.findByRole('tab', { name: 'Features' }));
    await user.click(await screen.findByRole('button', { name: 'Change Drilled tools' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change Drilled tools' });
    await user.click(await within(dialog).findByRole('button', { name: /^Not available/ }));
    expect(within(dialog).getByRole('checkbox', { name: /Ash lance/ })).toHaveAttribute('aria-disabled', 'true');

    await user.click(within(dialog).getByRole('button', { name: 'More about it: Ash lance' }));
    await user.click(within(dialog).getByRole('button', { name: 'Details of Ash lance' }));
    const sheet = await screen.findByRole('dialog', { name: 'Details' });

    expect(await within(sheet).findByRole('heading', { name: 'Ash lance' })).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Details' })).not.toBeInTheDocument());
    expect(dialog).toBeInTheDocument();
  });
});

describe('The print of a character sheet', () => {
  it('shows plain names and asks the server for no names', async () => {
    const { asked } = setUp({ path: '/characters/character-1/print' });

    expect((await screen.findAllByText(/Roof hatchet/)).length).toBeGreaterThan(0);

    expect(screen.queryByRole('button', { name: /Roof hatchet/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Roof hatchet|Fire hook/ })).not.toBeInTheDocument();
    expect(asked('characterLinkIndexQuery')).toHaveLength(0);
    expect(asked('entrySummaryCompendiumQuery')).toHaveLength(0);
  });
});
