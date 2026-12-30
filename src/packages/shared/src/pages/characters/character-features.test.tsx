import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CharacterDraft, CharacterPlay, PluginBundle } from '@lorewyrm/plugin-api';

import { Locale } from '../../i18n/locale';
import { campaignFixture, type CharacterFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { type EntryFixture, entryFixture } from '../../test/compendium-fixtures';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const path = '/campaigns/campaign-1/characters/character-1';
const watch = testBundleWithPackEntries('cinder-watch');
const warden: CharacterDraft = {
  systemId: 'cinder-watch',
  level: 2,
  values: { might: 2, quickness: 1 },
  choices: {
    'cinder-watch:calling:warden#drills': { entries: ['cinder-watch:tool:fire-hook', 'cinder-watch:tool:sling'] },
    'cinder-watch:calling:warden#calls': { options: ['fire', 'water'] },
    'cinder-watch:calling:warden#spare-call': { options: ['roof'] },
    'cinder-watch:calling:warden#oath': { options: ['teaching'] },
    'cinder-watch:calling:warden#lesson': { options: ['knots'] },
    'cinder-watch:calling:warden#trade': { entries: ['cinder-watch:feature:knot-lore'] },
    'create#watchword': { options: ['steady'] },
    'create#home': { options: ['tower'] },
    'create#motto': { options: ['last-out'] },
  },
  entries: [{ id: 'cinder-watch:calling:warden' }],
};
const withoutFeaturesField: PluginBundle = {
  ...watch,
  pack: {
    ...watch.pack,
    sheet: { ...watch.pack.sheet!, sections: watch.pack.sheet!.sections.filter(({ id }) => id !== 'gifts') },
  },
};

type SetUp = {
  character?: Partial<CharacterFixture>;
  play?: CharacterPlay;
  search?: string;
  locale?: Locale;
  bundle?: PluginBundle;
  compendium?: EntryFixture[];
};

function setUp({ character, play = {}, search = '?tab=gifts', locale, bundle = watch, compendium }: SetUp = {}) {
  const rulePlugin = rulePluginFixture(bundle);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(warden),
      draft: null,
      play: JSON.stringify(play),
      ruleSystem: { __typename: 'RuleSystem', id: 'cinder-watch', name: 'Cinder Watch' },
      rulePlugin,
      ...character,
    }),
  ];
  const { onMutation } = createCharacterMutations(characters, warden, rulePlugin);
  const app = renderApp({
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
  return { ...app, user: userEvent.setup() };
}

const feature = (name: string) => screen.findByRole('listitem', { name });
const group = (name: string) => screen.getByRole('region', { name });
const groupHeadings = () => screen.queryAllByRole('heading', { level: 3 }).map(({ textContent }) => textContent);
const pencil = (name: string) => screen.findByRole('button', { name: `Change ${name}` });
const filter = () => screen.getByRole('radiogroup', { name: 'Filter features' });

describe('features on the character sheet', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows one group per group of the plugin, in its order, with a filter that stays in the address', async () => {
    const { user, router } = setUp();
    await pencil('Bell calls');

    expect(groupHeadings()).toEqual(['At your post', 'Craft', 'Other', 'Other choices']);
    expect(
      within(filter())
        .getAllByRole('radio')
        .map(({ textContent }) => textContent),
    ).toEqual(['All', 'At your post', 'Craft', 'Other']);

    await user.click(within(filter()).getByRole('radio', { name: 'Craft' }));
    expect(router.state.location.search).toContain('features=craft');
    expect(groupHeadings()).toEqual(['Craft']);

    await user.click(within(filter()).getByRole('radio', { name: 'All' }));
    expect(router.state.location.search).not.toContain('features=');
  });

  it('takes an unknown filter in the address as all', async () => {
    setUp({ search: '?tab=gifts&features=nothing' });
    await feature('Whistle code');

    expect(within(filter()).getByRole('radio', { name: 'All' })).toBeChecked();
  });

  it('shows name, origin with level, text and uses of a feature', async () => {
    setUp();

    const roofSense = await feature('Roof sense');
    expect(roofSense).toHaveTextContent('Tower warden · Level 1');
    expect(await feature('Second wind')).toHaveTextContent('Tower warden · Level 2');
    const whistle = await feature('Whistle code');
    expect(within(whistle).getAllByRole('checkbox').length).toBeGreaterThan(0);
  });

  it('keeps the uses the same as on the actions', async () => {
    const { user } = setUp();
    const whistle = await feature('Whistle code');

    await user.click(within(whistle).getAllByRole('checkbox')[0]!);
    await user.click(screen.getByRole('tab', { name: 'Deeds' }));

    const action = await screen.findByRole('listitem', { name: /Whistle code/ });
    expect(within(action).getAllByRole('checkbox')[0]).toBeChecked();
  });

  it('shows what was chosen under its feature and not as a feature of its own', async () => {
    setUp();
    await pencil('Bell calls');

    const calls = await feature('Bell calls');
    expect(within(calls).getByText('Fire call')).toBeInTheDocument();
    expect(within(calls).getByText('Roof call')).toBeInTheDocument();
    expect(within(calls).getByText('Flames in sight.')).toBeInTheDocument();
    expect(within(await feature('Sworn oath')).getByText('Lesson')).toBeInTheDocument();
    expect(within(await feature('Second trade')).getByRole('button', { name: 'Knot lore' })).toBeInTheDocument();
    expect(screen.queryByRole('listitem', { name: 'Knot lore' })).not.toBeInTheDocument();
  });

  it('gives a choice that can change a pencil, and none to a level-up or a fixed one', async () => {
    setUp();
    await pencil('Bell calls');

    expect(screen.queryByRole('button', { name: 'Change Lesson' })).not.toBeInTheDocument();
    expect(within(await feature('Second trade')).queryByRole('button', { name: /^Change/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change choices' })).not.toBeInTheDocument();
  });

  it('keeps a changeable choice without a visible feature in a group of its own', async () => {
    const { user } = setUp();
    await pencil('Bell calls');

    const names = within(group('Other choices'))
      .getAllByRole('button', { name: /^Change/ })
      .map((button) => button.getAttribute('aria-label'));
    expect(names).toEqual(['Change Watchword', 'Change Motto']);
    await user.click(within(filter()).getByRole('radio', { name: 'Craft' }));
    expect(screen.queryByRole('region', { name: 'Other choices' })).not.toBeInTheDocument();
  });

  it('puts the choices at the end of the tab when the sheet has no features field', async () => {
    setUp({ bundle: withoutFeaturesField, search: '' });

    const choices = await screen.findByRole('region', { name: 'Other choices' });
    expect(within(choices).getByRole('button', { name: 'Change Bell calls' })).toBeInTheDocument();
  });

  it('saves from the pencil and gives it the focus back', async () => {
    const { user } = setUp();
    const button = await pencil('Bell calls');

    await user.click(button);
    const dialog = await screen.findByRole('dialog', { name: 'Change Bell calls' });
    await user.click(await within(dialog).findByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(button).toHaveFocus());
  });

  it('shows everything but no pencil to someone who may not edit', async () => {
    setUp({ character: { viewerCanEdit: false } });

    const whistle = await feature('Whistle code');
    expect(whistle).toHaveTextContent('Tower warden');
    expect(screen.queryByRole('button', { name: /^Change/ })).not.toBeInTheDocument();
  });

  it('speaks German', async () => {
    setUp({ locale: Locale.German });
    await screen.findByRole('button', { name: 'Glockenrufe ändern' });

    expect(screen.getByRole('radiogroup', { name: 'Merkmale filtern' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Weitere Auswahlen' })).toBeInTheDocument();
  });

  it('keeps the plain list for the printed sheet', async () => {
    setUp();
    await pencil('Bell calls');

    act(() => void window.dispatchEvent(new Event('beforeprint')));

    expect(screen.queryByRole('radiogroup', { name: 'Filter features' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Change/ })).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Features' })).toHaveTextContent('Whistle code');
    act(() => void window.dispatchEvent(new Event('afterprint')));
  });

  it('shows a chosen entry in a row of its own when the book of its feature is closed', async () => {
    const trade = entryFixture({
      id: 'cinder-watch:feature:second-trade',
      systemId: 'cinder-watch',
      type: 'feature',
      name: 'Second trade',
      description: 'Invented words of the trade.',
      restricted: true,
      data: JSON.stringify({ group: 'craft' }),
    });
    setUp({ compendium: [trade] });
    await waitFor(async () => expect(await feature('Second trade')).toHaveTextContent('Book not available'));

    expect(await feature('Knot lore')).toBeInTheDocument();
    expect(await feature('Second trade')).not.toHaveTextContent('Invented words of the trade.');
  });

  it('says that the book is not available when it hides what was chosen', async () => {
    const calling = entryFixture({
      id: 'cinder-watch:calling:warden',
      systemId: 'cinder-watch',
      type: 'calling',
      name: 'Tower warden',
      description: 'Invented words of the calling.',
      restricted: true,
      data: null,
    });
    setUp({ compendium: [calling] });
    await pencil('Bell calls');
    const calls = await feature('Bell calls');

    await waitFor(() => expect(calls).not.toHaveTextContent('Fire call'));
    expect(calls).toHaveTextContent('Book not available');
    expect(calls).not.toHaveTextContent('Nothing chosen');
  });

  it.each([
    { whose: 'an SRD text', viewerIsOwner: false, restricted: false },
    { whose: 'a book of the reader', viewerIsOwner: true, restricted: false },
    { whose: 'an own character in a campaign with a locked book', viewerIsOwner: true, restricted: true },
    { whose: 'the character of somebody else', viewerIsOwner: false, restricted: true },
    { whose: 'a book locked after the choice was made', viewerIsOwner: true, restricted: true },
  ])('shows the text only with an open book: $whose', async ({ viewerIsOwner, restricted }) => {
    const oath = entryFixture({
      id: 'cinder-watch:feature:sworn-oath',
      systemId: 'cinder-watch',
      type: 'feature',
      name: 'Sworn oath',
      description: 'Invented words of the oath.',
      restricted,
      data: JSON.stringify({ group: 'post' }),
    });
    setUp({ character: { viewerIsOwner }, compendium: [oath] });
    await pencil('Bell calls');
    const row = await feature('Sworn oath');

    if (restricted) {
      await waitFor(() => expect(row).toHaveTextContent('Book not available'));
      expect(row).not.toHaveTextContent('Invented words of the oath.');
      expect(row).not.toHaveTextContent('Teaching');
      expect(row).not.toHaveTextContent('Nothing chosen');
      expect(within(row).getByRole('button', { name: 'Change Oath' })).toBeInTheDocument();
    } else {
      await waitFor(() => expect(row).toHaveTextContent('Invented words of the oath.'));
      expect(row).not.toHaveTextContent('Book not available');
    }
  });

  it('shows under a chosen entry the text of the rule system, and only the name without one', async () => {
    setUp();
    await pencil('Drilled tools');
    const drills = await feature('Practised hands');

    await waitFor(() => expect(drills).toHaveTextContent('Trick: drag the target one step towards you.'));
    expect(drills).toHaveTextContent('Trick: the bead marks the target with soot.');
    const trade = await feature('Second trade');
    const knotLore = within(trade).getByRole('button', { name: 'Knot lore' });
    expect(knotLore.closest('li')).toHaveTextContent(/^Knot lore$/);
  });

  it.each([
    { locked: 'the chosen entry', id: 'cinder-watch:tool:fire-hook', type: 'tool', name: 'Fire hook' },
    {
      locked: 'the entry that asks for the choice',
      id: 'cinder-watch:calling:warden',
      type: 'calling',
      name: 'Tower warden',
    },
    {
      locked: 'the feature of the choice',
      id: 'cinder-watch:feature:practised-hands',
      type: 'feature',
      name: 'Practised hands',
    },
  ])('never shows the text of the rule system when the book of $locked is closed', async ({ id, type, name }) => {
    const trick = 'drag the target one step';
    let wasShown = false;
    const observer = new MutationObserver(() => {
      wasShown ||= document.body.textContent?.includes(trick) === true;
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    const locked = entryFixture({ id, systemId: 'cinder-watch', type, name, restricted: true, data: null });
    setUp({ compendium: [locked] });
    await pencil('Drilled tools');
    const drills = await feature('Practised hands');

    await waitFor(() => expect(drills).toHaveTextContent('Book not available'));
    observer.disconnect();
    expect(wasShown).toBe(false);
  });
});
