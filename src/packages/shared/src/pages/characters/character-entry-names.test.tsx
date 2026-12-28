import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, Choice, Entry, PluginBundle } from '@lorewyrm/plugin-api';

import {
  campaignFixture,
  characterCampaignFixture,
  characterFixture,
  createFixtureApi,
  workflowDraftFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { clickOutsideAct } from '../../test/click-outside-act';
import { findDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

const warden = 'lantern-guild:path:warden';
const draft: CharacterDraft = {
  systemId: 'lantern-guild',
  level: 1,
  values: { nerve: 1, wit: 1, voice: 1, grit: 0, luck: 0, charm: 0 },
  choices: {},
  entries: [],
};
const asWarden: CharacterDraft = { ...draft, entries: [{ id: warden }] };

const descriptions: Record<string, string> = {
  [warden]: 'Wardens know their Lockwork.',
  'lantern-guild:craft:maps': 'Drawn with a Spyglass at hand.',
  'lantern-guild:calling:lampwright': 'Bound to the [Warden](entry:lantern-guild:path:warden).',
};

const optionTexts: Record<string, string> = {
  amber: 'Warm light to polish a Spyglass by.',
  climbing: 'Up any wall with a Grapnel.',
};

function withOptionTexts(choice: Choice): Choice {
  if (choice.type !== 'pick' || !choice.options) {
    return choice;
  }
  return {
    ...choice,
    options: choice.options.map((option) => {
      const text = optionTexts[option.id];
      return text ? { ...option, description: { en: text } } : option;
    }),
  };
}

function bundle(): PluginBundle {
  const found = testBundle('lantern-guild');
  const entries = found.pack.entries.map((entry): Entry => {
    const text = descriptions[entry.id];
    const choices = entry.choices?.map((choice) => withOptionTexts(choice));
    return { ...entry, ...(text ? { description: { en: text } } : {}), ...(choices ? { choices } : {}) };
  });
  return { ...found, pack: { ...found.pack, entries } };
}

type Place = readonly [
  title: string,
  path: string,
  currentCampaign: ReturnType<typeof characterCampaignFixture> | null,
];

const places: readonly Place[] = [
  ['in a campaign', '/campaigns/campaign-1/characters/character-1/workflow', characterCampaignFixture()],
  ['without a campaign', '/characters/character-1/workflow', null],
];

function setUp([, path, currentCampaign]: Place, stepId: string, state: CharacterDraft, workflowId = 'create') {
  const found = bundle();
  const rulePlugin = rulePluginFixture(found);
  const ruleSystem = { __typename: 'RuleSystem', id: 'lantern-guild', name: 'Lantern Guild' };
  const characters = [
    characterFixture({
      rulePlugin,
      ruleSystem,
      currentCampaign,
      draft: workflowDraftFixture({ workflowId, stepId, state: JSON.stringify(state) }),
    }),
  ];
  const { onMutation, calls } = createCharacterMutations(characters, draft, rulePlugin);
  const fetchGraphQL = createFixtureApi({
    campaigns: currentCampaign ? [campaignFixture({ rulePlugin, ruleSystem, characters })] : [],
    characters,
    onMutation,
    onQuery: (name) => (name === 'characterLinkIndexQuery' ? { compendiumLinkTargets: [] } : {}),
  });
  const app = renderApp({ path, fetchGraphQL, createPluginHost: () => createTestPluginHost([]) });
  const cardQueries = () => fetchGraphQL.mock.calls.filter(([{ query }]) => query.includes('query entrySummary'));
  const saved = () => calls.filter(({ name }) => name === 'saveCharacterDraft');

  const word = currentCampaign ? 'link' : 'button';

  return { ...app, user: userEvent.setup(), cardQueries, saved, word };
}

const name = (text: string, container: HTMLElement = document.body) =>
  within(container).getByRole('button', { name: text });
const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 400)));

describe.each(places)('Entry names in the flows of a character %s', (...place) => {
  it('explains options, chooses by their name and links the texts of the chosen entry', async () => {
    const { container, user, cardQueries, word } = setUp(place, 'path', draft);

    const radio = await screen.findByRole('radio', { name: 'Warden' });
    expect(name('More about it: Tinker')).toBeInTheDocument();

    await user.hover(screen.getByText('Warden'));
    expect(await screen.findByText('Wardens know their Lockwork.')).toBeInTheDocument();
    expect(radio).not.toBeChecked();
    await user.unhover(screen.getByText('Warden', { selector: 'label span' }));

    await user.click(screen.getByText('Warden', { selector: 'label span' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Choose' }));
    const chosen = await screen.findByRole('region', { name: 'Warden' });
    expect(radio).not.toBeInTheDocument();
    expect(name('Warden', chosen)).toBeInTheDocument();
    expect(await within(chosen).findByRole(word, { name: 'Lockwork' })).toBeInTheDocument();
    expect(cardQueries().length).toBeGreaterThan(0);
    await expectNoAxeViolations(container);
  });

  it('opens no card while the arrow keys move through the options', async () => {
    const { user, cardQueries } = setUp(place, 'path', draft);
    const radio = await screen.findByRole('radio', { name: 'Warden' });

    act(() => radio.focus());
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{ArrowDown}');
    await pause();

    expect(cardQueries()).toHaveLength(0);
  });

  it('shows the card of the details button in the opened text on keyboard focus', async () => {
    const { user, cardQueries } = setUp(place, 'path', draft);
    await screen.findByRole('radio', { name: 'Warden' });
    const radios = screen.getAllByRole('radio');

    act(() => radios[0]!.focus());
    await user.tab();
    expect(document.activeElement).toHaveAccessibleName(/^More about it: /);
    await user.keyboard('{Enter}');
    const details = await screen.findByRole('button', { name: /^Details of / });
    for (let step = 0; step < 4 && document.activeElement !== details; step += 1) {
      await user.tab();
    }

    expect(details).toHaveFocus();
    await waitFor(() => expect(cardQueries().length).toBeGreaterThan(0));
  });

  it('links names inside an option without choosing it', async () => {
    const { saved, word, user } = setUp(place, 'lantern', asWarden);
    const crafts = await screen.findByRole('group', { name: 'Crafts' });

    await user.click(await within(crafts).findByRole('button', { name: 'More about it: Lockwork' }));
    expect(await within(crafts).findByRole('button', { name: 'Details of Lockwork' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Warden' }).length).toBeGreaterThan(0);
    const taken = within(crafts).getByRole('checkbox', { name: 'Wick trimming' });
    expect(taken).toHaveAccessibleDescription(/You already have this from Warden/);
    expect(within(crafts).getAllByRole(word, { name: 'Warden' }).length).toBeGreaterThan(0);
    expect(saved()).toHaveLength(0);
  });

  it.each([
    ['card', 'radio', 'Amber', 'Spyglass'],
    ['checkbox', 'checkbox', 'Climbing', 'Grapnel'],
  ])('opens the details of a linked word in a %s without choosing it', async (_, role, option, linked) => {
    const { saved, word } = setUp(place, 'lantern', asWarden);
    const control = await screen.findByRole(role, { name: new RegExp(option) });

    clickOutsideAct(await screen.findByRole(word, { name: linked }));

    expect(await findDetails(linked)).toBeInTheDocument();
    expect(control).not.toBeChecked();
    expect(saved()).toHaveLength(0);
  });

  it('gives the focus back to the radio button after a confirmation asked for by a click on the text', async () => {
    const { user } = setUp(place, 'lantern', asWarden);
    const green = await screen.findByRole('radio', { name: 'Green' });

    await user.click(screen.getByText('Burns long and smells of copper.'));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(green).toHaveFocus());
    expect(green).not.toBeChecked();
  });

  it('opens the details of equipment without a text and keeps the step', async () => {
    const { user } = setUp(place, 'gear', asWarden);

    await user.click(await screen.findByRole('button', { name: 'More about it: Rope' }));
    clickOutsideAct(screen.getByRole('button', { name: 'Details of Rope' }));

    expect(await findDetails('Rope')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('checkbox', { name: /Rope/ })).not.toBeChecked();
    expect(screen.getByRole('heading', { level: 2, name: 'Gear' })).toBeInTheDocument();
  });

  it('names what was chosen in the review', async () => {
    const { container } = setUp(place, 'review', {
      ...asWarden,
      entries: [...asWarden.entries, { id: 'lantern-guild:gear:rope' }],
      choices: { [`${warden}#crafts`]: { entries: ['lantern-guild:craft:maps'] } },
    });

    const path = await screen.findByRole('region', { name: 'Path' });
    expect(name('Warden', path)).toBeInTheDocument();
    expect(name('Map making', screen.getByRole('region', { name: 'Lantern' }))).toBeInTheDocument();
    expect(name('Rope', screen.getByRole('region', { name: 'Gear' }))).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('explains the options of a level-up', async () => {
    const { user, word } = setUp(place, 'calling', { ...asWarden, level: 2 }, 'level-up');
    const radio = await screen.findByRole('radio', { name: 'Lampwright' });
    expect(name('More about it: Lampwright')).toBeInTheDocument();

    await user.click(screen.getByText('Lampwright'));

    expect(radio).not.toBeInTheDocument();
    const chosen = await screen.findByRole('region', { name: 'Lampwright' });
    expect(name('Lampwright', chosen)).toBeInTheDocument();
    expect(within(chosen).getByRole(word, { name: 'Warden' })).toHaveAttribute('data-quiet', 'true');
  });
});
