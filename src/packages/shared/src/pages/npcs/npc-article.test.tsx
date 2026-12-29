import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations, typeInMarkdownEditor } from '@lorewyrm/design-system/testing';

import { Locale } from '../../i18n/locale';
import {
  type ArticleFixture,
  articleFixture,
  campaignFixture,
  characterFixture,
  createFixtureApi,
  type FixtureApiOptions,
  noVitalsFixture,
  statblockFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { clickOutsideAct } from '../../test/click-outside-act';
import { caveToad, entryFixture, lockedEntry } from '../../test/compendium-fixtures';
import { findDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';
import { scopeOf, surfaceOf, testSurface, themed } from '../../test/themed-plugin';

const list = '/campaigns/campaign-1/npcs';
const page = `${list}/vex`;
const dagger = entryFixture({
  id: 'dnd-2024:weapon:dagger',
  type: 'weapon',
  name: 'Dagger',
  description: 'A short blade.',
  data: null,
  facets: [],
  rarity: { __typename: 'EntryRarity', level: 2, name: 'Uncommon' },
});

const emptyDetails = {
  __typename: 'NpcDetails',
  appearance: null as string | null,
  background: null as string | null,
  motivation: null as string | null,
  relationships: null as string | null,
  rumours: null as string | null,
  secret: null as string | null,
  statblock: null as Record<string, unknown> | null,
  vitals: noVitalsFixture(),
  loot: [] as Record<string, unknown>[] | null,
};

const fullDetails = {
  ...emptyDetails,
  appearance: 'A scar across the cheek.',
  rumours: 'She is a ghost.',
  secret: 'Works for the crown.',
  statblock: {
    __typename: 'NpcStatblock',
    entryId: caveToad.id,
    statblockId: null,
    characterId: null,
    choices: [],
    character: null,
  },
  loot: [
    { __typename: 'LootItem', entryId: dagger.id, text: null, count: 1 },
    { __typename: 'LootItem', entryId: null, text: '2W6 gold', count: 1 },
    { __typename: 'LootItem', entryId: null, text: 'A letter', count: 1 },
  ],
};

const plotTexts = {
  motivation: 'Wants the crown.',
  relationships: 'Hates Mira.',
  rumours: 'She is a ghost.',
};

const ownStatblock = {
  __typename: 'NpcStatblock',
  entryId: null,
  statblockId: 'statblock-1',
  characterId: null,
  choices: [],
  character: null,
};

function npc(details: Partial<typeof emptyDetails> | null = {}, overrides: Partial<Record<string, unknown>> = {}) {
  return articleFixture({
    id: 'vex',
    name: 'Captain Vex',
    category: 'PERSON',
    isCampaignArticle: true,
    npc: details && { ...emptyDetails, ...details },
    ...overrides,
  });
}

function npcCharacter(overrides: Partial<Record<string, unknown>> = {}) {
  return characterFixture({
    id: 'character-npc',
    name: 'Vex',
    status: 'ACTIVE',
    owner: null,
    npcArticleId: 'vex',
    state: JSON.stringify({ systemId: 'dnd-2024', level: 5, values: {}, choices: {}, entries: [] }),
    play: JSON.stringify({ used: { hitPoints: 4 } }),
    calculation: {
      __typename: 'CharacterCalculation',
      pluginVersion: testBundle('dnd-2024').manifest.version,
      stats: JSON.stringify({ values: { armorClass: 17 }, resources: { hitPoints: { max: 40 } } }),
      rolls: '[]',
    },
    draft: null,
    rulePlugin: rulePluginFixture(testBundle('dnd-2024')),
    ...overrides,
  });
}

const sheetStatblock = {
  __typename: 'NpcStatblock',
  entryId: null,
  statblockId: null,
  characterId: 'character-npc',
  choices: [],
  character: { __typename: 'Character', id: 'character-npc', name: 'Vex' },
};

function setUp(
  path: string,
  articles: ArticleFixture[],
  {
    campaign = {},
    locale,
    message,
    packFailures = 0,
  }: {
    campaign?: Partial<Record<string, unknown>>;
    locale?: Locale;
    message?: string;
    packFailures?: number;
  } = {},
) {
  const calls: { name: string; variables: Record<string, unknown> }[] = [];
  const onMutation: FixtureApiOptions['onMutation'] = (name, variables) => {
    const field = name.replace(/^use|Mutation$/g, '').replace(/^./, (first) => first.toLowerCase());
    calls.push({ name: field, variables });
    if (message) {
      return {
        [field]: { article: null, errors: [{ __typename: 'ValidationError', __isError: 'ValidationError', message }] },
      };
    }
    if (field === 'startNpcCharacter') {
      return { [field]: { character: npcCharacter({ status: 'DRAFT', state: null }), errors: null } };
    }
    const index = articles.findIndex(({ id }) => id === variables.id);
    if (field === 'setArticleStatus') {
      articles[index] = { ...articles[index]!, status: variables.status as string };
    }
    return { [field]: { article: articles[index], errors: null } };
  };
  const failures = { left: packFailures };
  const app = renderApp({
    path,
    locale,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ rulePlugin: rulePluginFixture(testBundle('dnd-2024')), ...campaign })],
      worlds: [worldFixture()],
      compendium: [caveToad, dagger, lockedEntry],
      articles,
      onMutation,
      onQuery: (name) => {
        if (name === 'usePluginSourceQuery' && failures.left-- > 0) {
          throw new Error('offline');
        }
        return {};
      },
    }),
  });

  return { ...app, user: userEvent.setup(), calls };
}

const player = { viewerRole: 'PLAYER', viewerCanEdit: false };

async function edit(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Edit' }));
  return screen.findByRole('form', { name: 'Edit article' });
}

describe('an NPC for a game master', () => {
  it('edits the aliases and says who sees them', async () => {
    const { user, calls } = setUp(page, [npc({}, { aliases: ['The Captain'] })]);
    const form = await edit(user);
    const field = within(form).getByRole('textbox', { name: 'Aliases' });
    expect(field).toHaveAccessibleDescription(/Players see them once the NPC is published/);

    await user.type(field, 'Fog Queen{Enter}');
    await user.click(within(form).getByRole('button', { name: 'Remove The Captain' }));
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls[0]?.variables).toMatchObject({ id: 'vex', aliases: ['Fog Queen'] }));
  });

  it('shows the filled texts, the secret, the stat block and the loot', async () => {
    const { container } = setUp(page, [npc(fullDetails)]);

    expect(await screen.findByRole('heading', { name: 'Appearance' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Background' })).not.toBeInTheDocument();
    const secrets = screen.getByRole('region', { name: 'Behind the screen' });
    expect(within(secrets).getByText('Game masters only')).toBeInTheDocument();
    expect(within(secrets).getByText('Works for the crown.')).toBeInTheDocument();
    expect(await within(secrets).findByRole('link', { name: 'Cave Toad' })).toBeInTheDocument();
    const loot = await within(secrets).findByRole('list', { name: 'Loot' });
    expect(within(loot).getByRole('link', { name: 'Dagger' })).toBeInTheDocument();
    expect(within(loot).getAllByText('Uncommon')).toHaveLength(1);
    expect(within(loot).getByText('Average 7')).toBeInTheDocument();
    expect(within(loot).getAllByRole('button')).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it('keeps motivation, relationships and rumours behind the screen', async () => {
    setUp(page, [npc({ ...plotTexts, appearance: 'A scar across the cheek.', background: 'Once in the navy.' })]);

    const secrets = await screen.findByRole('region', { name: 'Behind the screen' });
    for (const text of Object.values(plotTexts)) {
      expect(within(secrets).getByText(text)).toBeInTheDocument();
    }
    expect(
      within(secrets)
        .getAllByRole('heading', { level: 4 })
        .slice(0, 3)
        .map(({ textContent }) => textContent),
    ).toEqual(['Motivation', 'Relationships', 'Rumours']);
    for (const text of ['A scar across the cheek.', 'Once in the navy.']) {
      expect(screen.getByText(text)).toBeInTheDocument();
      expect(within(secrets).queryByText(text)).not.toBeInTheDocument();
    }
  });

  it.each(Object.entries(plotTexts))('marks the %s in the short view as for game masters only', async (field, text) => {
    const mate = npc(null, { id: 'mate', name: 'Old Marrow', content: 'Sails with [the captain](ref:article:vex).' });
    setUp(`${list}/mate`, [mate, npc({ [field]: text })], {
      campaign: {
        linkTargets: [
          {
            __typename: 'LinkTarget',
            kind: 'ARTICLE',
            targetId: 'vex',
            name: 'Captain Vex',
            aliases: [],
            category: 'PERSON',
            isCampaignArticle: true,
          },
        ],
      },
    });

    clickOutsideAct(await screen.findByRole('link', { name: 'the captain' }));

    const peek = await findDetails('Captain Vex');
    const secrets = await within(peek).findByRole('region', { name: 'Behind the screen' });
    expect(within(secrets).getByText('Game masters only')).toBeInTheDocument();
    expect(within(secrets).getByText(text)).toBeInTheDocument();
    expect(within(peek).queryByText('This article has no content yet.')).not.toBeInTheDocument();
  });

  it('rolls the dice of a loot item', async () => {
    const { user } = setUp(page, [npc(fullDetails)]);
    const loot = await screen.findByRole('list', { name: 'Loot' });

    await user.click(within(loot).getByRole('button', { name: 'Roll 2W6 gold: 2d6' }));

    const result = within(loot).getByRole('status');
    expect(result).toHaveTextContent(/2W6 gold: rolled (\d|1[0-2])$/);
  });

  it('writes dice and averages in German', async () => {
    setUp(page, [npc({ loot: [{ __typename: 'LootItem', entryId: null, text: '1d6 Dolche', count: 1 }] })], {
      locale: Locale.German,
    });

    expect(await screen.findByRole('button', { name: '1d6 Dolche würfeln: 1W6' })).toBeInTheDocument();
    expect(screen.getByText('Im Schnitt 3,5')).toBeInTheDocument();
  });

  it('shows an item on hover and opens it on click', async () => {
    const { user } = setUp(page, [npc(fullDetails)]);
    const link = await screen.findByRole('link', { name: 'Dagger' });

    await user.hover(link);
    expect(await screen.findByText('A short blade.')).toBeInTheDocument();

    clickOutsideAct(link);
    expect(await findDetails('Dagger')).toBeInTheDocument();
  });

  it('shows an own stat block', async () => {
    setUp(page, [npc({ statblock: ownStatblock })], {
      campaign: { statblocks: [statblockFixture({ id: 'statblock-1', data: '{"cr":"1/2","ac":14}' })] },
    });

    expect(await screen.findByRole('link', { name: 'Harbour Guard' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/statblocks/statblock-1',
    );
    expect(await screen.findByText('1/2 (100 XP; PB +2)')).toBeInTheDocument();
  });

  it.each([
    ['a deleted stat block', ownStatblock, 'This stat block no longer exists'],
    [
      'a locked book',
      {
        __typename: 'NpcStatblock',
        entryId: lockedEntry.id,
        statblockId: null,
        characterId: null,
        choices: [],
        character: null,
      },
      'This entry is locked',
    ],
  ])('explains %s', async (_case, statblock, notice) => {
    setUp(page, [npc({ statblock })]);

    expect(await screen.findByText(notice)).toBeInTheDocument();
  });

  it.each([
    ['nothing', {}, true],
    ['only a motivation', { motivation: 'Gold.' }, false],
    ['only a stat block', { statblock: fullDetails.statblock }, false],
    ['only loot', { loot: fullDetails.loot }, false],
  ])('says whether an NPC with %s is empty', async (_case, details, isEmpty) => {
    setUp(page, [npc(details)]);

    expect(await screen.findByRole('heading', { level: 2, name: 'Captain Vex' })).toBeInTheDocument();
    expect(screen.queryAllByText('This article has no content yet.')).toHaveLength(isEmpty ? 1 : 0);
  });

  it('publishes the NPC, marks it in the list and offers undo', async () => {
    const { user, calls } = setUp(page, [npc()]);
    const publish = await screen.findByRole('button', { name: 'Publish' });
    expect(publish).toHaveAccessibleDescription(
      /except what is behind the screen: motivation, relationships, rumours, secret, stat block and loot\.$/,
    );

    await user.click(publish);

    const menu = await screen.findByRole('button', { name: 'Change status: Published' });
    await waitFor(() => expect(menu).toHaveFocus());
    expect(publish).not.toBeInTheDocument();
    expect(calls).toEqual([{ name: 'setArticleStatus', variables: { id: 'vex', status: 'PUBLISHED' } }]);
    expect(await within(screen.getByRole('list', { name: 'NPCs' })).findByText('Published')).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(calls[1]?.variables).toEqual({ id: 'vex', status: 'DRAFT' }));
  });

  it('keeps the status when publishing fails', async () => {
    const { user } = setUp(page, [npc()], { message: 'Not possible now.' });

    await user.click(await screen.findByRole('button', { name: 'Publish' }));

    expect(await screen.findByText('Not possible now.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change status: Draft' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
  });
});

describe('the role of a person', () => {
  const worldPage = '/worlds/world-1/wiki/vex';
  const summaryOf = (field: string, name: string) => ({
    __typename: 'ArticleReference',
    field,
    target: { __typename: 'ArticleSummary', articleId: field, name, category: 'GENERAL', isCampaignArticle: true },
  });

  it('is edited as text next to faction and location, without the former field names', async () => {
    const references = ['faction', 'location', 'affiliation', 'residence'].map((field) => summaryOf(field, 'Fog'));
    const { container, user, calls } = setUp(page, [npc({}, { role: 'Smuggler', references })]);
    const form = await edit(user);
    const role = within(form).getByRole('textbox', { name: 'Role' });
    expect(role).toHaveValue('Smuggler');
    expect(role).toHaveAttribute('maxlength', '200');
    expect(within(form).getByRole('button', { name: 'Faction' })).toBeInTheDocument();
    expect(within(form).getByRole('button', { name: 'Location' })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.clear(role);
    await user.type(role, 'Harbour master');
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.variables).toMatchObject({
      role: 'Harbour master',
      references: [
        { field: 'faction', targetId: 'faction' },
        { field: 'location', targetId: 'location' },
      ],
    });
  });

  it('is cleared with an empty text', async () => {
    const { user, calls } = setUp(page, [npc({}, { role: 'Smuggler' })]);
    const form = await edit(user);

    await user.clear(within(form).getByRole('textbox', { name: 'Role' }));
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls[0]?.variables).toMatchObject({ role: '' }));
  });

  it('is not sent when only another field changes', async () => {
    const { user, calls } = setUp(page, [npc({}, { role: 'Smuggler' })]);
    const form = await edit(user);

    await user.type(within(form).getByRole('textbox', { name: 'Short description' }), 'Rules the fog');
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls[0]?.variables).toMatchObject({ summary: 'Rules the fog', role: null }));
  });

  it('is neither shown nor sent for another category', async () => {
    const { user, calls } = setUp(page.replace('/npcs/', '/articles/'), [npc(null, { category: 'PLOT' })]);
    const form = await edit(user);
    expect(within(form).queryByRole('textbox', { name: 'Role' })).not.toBeInTheDocument();

    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls[0]?.variables).toMatchObject({ role: null }));
  });

  it('is also there for a person of a world', async () => {
    const { user } = setUp(worldPage, [npc(null, { isCampaignArticle: false, role: 'Queen' })]);
    expect(await screen.findByText('Queen')).toBeInTheDocument();

    const form = await edit(user);

    expect(within(form).getByRole('textbox', { name: 'Role' })).toHaveValue('Queen');
  });

  it.each([
    ['a game master', {}, null, true],
    ['a player', player, null, false],
    ['a player', player, 'Smuggler', true],
  ])('is a fact for %s', async (_case, campaign, role, isShown) => {
    setUp(page, [npc({}, { role, status: 'PUBLISHED', viewerCanEdit: campaign !== player })], { campaign });

    expect(await screen.findByRole('heading', { level: 2, name: 'Captain Vex' })).toBeInTheDocument();
    expect(screen.queryAllByText('Role', { selector: 'dt' })).toHaveLength(isShown ? 1 : 0);
    expect(screen.queryAllByText(role ?? 'Smuggler', { selector: 'dd' })).toHaveLength(role ? 1 : 0);
  });

  it('explains what belonging to an article means', async () => {
    const { user } = setUp(page, [npc()]);
    const form = await edit(user);

    expect(within(form).getByRole('button', { name: 'Belongs to' })).toHaveAccessibleDescription(
      'The parent article in the tree, such as a city or a chapter.',
    );
  });
});

describe('the NPC editor', () => {
  it('edits the secret texts behind the screen and sends all texts', async () => {
    const { user, calls } = setUp(page, [npc({ ...plotTexts, background: 'Once in the navy.' })]);
    const form = await edit(user);
    const secrets = within(form).getByRole('region', { name: 'Behind the screen' });
    for (const name of ['Motivation', 'Relationships', 'Rumours', 'Secret']) {
      expect(within(secrets).getByRole('textbox', { name })).toBeInTheDocument();
    }
    for (const name of ['Appearance', 'Background']) {
      expect(within(form).getByRole('textbox', { name })).toBeInTheDocument();
      expect(within(secrets).queryByRole('textbox', { name })).not.toBeInTheDocument();
    }

    typeInMarkdownEditor(within(secrets).getByRole('textbox', { name: 'Secret' }), 'Works for the crown.');
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(calls[0]?.variables.npc).toMatchObject({
        ...plotTexts,
        appearance: null,
        background: 'Once in the navy.',
        secret: 'Works for the crown.',
      }),
    );
  });

  it('adds loot and a stat block and sends all details', async () => {
    const { container, user, calls } = setUp(page, [npc(fullDetails)], {
      campaign: { statblocks: [statblockFixture()] },
    });
    const form = await edit(user);
    const loot = await within(form).findByRole('list', { name: 'Loot' });
    expect(within(loot).getByText('Dagger')).toBeInTheDocument();
    expect(within(loot).getByText('Uncommon')).toBeInTheDocument();
    await expectNoAxeViolations(container);

    const search = within(form).getByRole('combobox', { name: 'Add loot' });
    await user.type(search, 'W6 × 10 silver');
    await user.click(await within(form).findByRole('option', { name: /as free text/ }));
    expect(within(loot).getByText('1d6 × 10, average 35')).toBeInTheDocument();
    expect(search).toHaveValue('');

    await user.type(search, 'dag');
    await user.click(await within(form).findByRole('option', { name: /^Dagger/ }));
    await user.click(within(loot).getByRole('button', { name: 'Remove A letter' }));
    expect(search).toHaveFocus();

    await user.click(within(form).getByRole('button', { name: 'Change the stat block' }));
    await user.click(await within(form).findByRole('option', { name: /Harbour Guard/ }));
    expect(within(form).getByRole('button', { name: 'Remove Harbour Guard' })).toBeInTheDocument();
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.variables.npc).toEqual({
      appearance: 'A scar across the cheek.',
      background: null,
      motivation: null,
      relationships: null,
      rumours: 'She is a ghost.',
      secret: 'Works for the crown.',
      statblock: { entryId: null, statblockId: 'statblock-1', characterId: null },
      loot: [
        { entryId: dagger.id, text: null, count: 1 },
        { entryId: null, text: '2W6 gold', count: 1 },
        { entryId: null, text: 'W6 × 10 silver', count: 1 },
        { entryId: dagger.id, text: null, count: 1 },
      ],
    });
  });

  it('links loot typed as free text, keeps the amount and unlinks it again', async () => {
    const compendiumLinkTargets = [
      {
        __typename: 'CompendiumLinkTarget',
        entryId: dagger.id,
        replacedIds: [],
        type: 'weapon',
        name: 'Dagger',
        texts: [{ __typename: 'CompendiumLinkText', language: 'de', name: 'Dolch', wordForms: [], listForms: [] }],
      },
    ];
    const loot = [{ __typename: 'LootItem', entryId: dagger.id, text: null, count: 2 }];
    const { user, calls } = setUp(page, [npc({ loot })], { campaign: { compendiumLinkTargets } });
    const form = await edit(user);
    const listed = await within(form).findByRole('list', { name: 'Loot' });

    await user.click(within(listed).getByRole('button', { name: 'Unlink 2 × Dagger' }));
    await user.type(within(form).getByRole('combobox', { name: 'Add loot' }), '3 Dolche');
    await user.click(await within(form).findByRole('option', { name: /as 3 × Dagger/ }));
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(calls[0]?.variables.npc).toMatchObject({
        loot: [
          { entryId: null, text: '2 × Dagger', count: 1 },
          { entryId: dagger.id, text: null, count: 3 },
        ],
      }),
    );
  });

  it('removes the stat block', async () => {
    const { user, calls } = setUp(page, [npc(fullDetails)]);
    const form = await edit(user);

    await user.click(await within(form).findByRole('button', { name: 'Remove Cave Toad' }));
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls[0]?.variables.npc).toMatchObject({ statblock: null }));
  });

  it('works without a rule system plugin', async () => {
    const { user, calls } = setUp(page, [npc(fullDetails)], { campaign: { rulePlugin: null } });
    const form = await edit(user);

    expect(await within(form).findByText('This rule system has no plugin')).toBeInTheDocument();
    expect(within(form).getByRole('combobox', { name: 'Add loot' })).toBeInTheDocument();
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(calls[0]?.variables.npc).toMatchObject({ statblock: { entryId: caveToad.id, statblockId: null } }),
    );
  });

  it('keeps stored details when an article becomes a person', async () => {
    const { user, calls } = setUp(page, [npc(null, { category: 'GENERAL' })]);
    const form = await edit(user);

    await user.click(within(form).getByRole('combobox', { name: 'Category' }));
    await user.click(await screen.findByRole('option', { name: 'Person' }));
    expect(within(form).getByText('Save the article as a person first')).toBeInTheDocument();
    expect(within(form).getByText('Role')).toBeInTheDocument();
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls[0]?.variables).toMatchObject({ category: 'PERSON', npc: null }));
  });

  it('keeps the form open when saving fails', async () => {
    const { user } = setUp(page, [npc()], { message: 'The stat block does not exist in this campaign.' });
    const form = await edit(user);

    await user.click(within(form).getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('The stat block does not exist in this campaign.')).toBeInTheDocument();
    expect(form).toBeInTheDocument();
  });
});

describe('an NPC for a player', () => {
  it('shows the published NPC without status, unset fields and actions', async () => {
    const released = npc(
      { appearance: 'A scar across the cheek.', loot: null },
      { status: 'PUBLISHED', viewerCanEdit: false },
    );
    const { container } = setUp(page, [released], { campaign: player });

    expect(await screen.findByRole('heading', { level: 2, name: 'Captain Vex' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'NPCs' })).toBeInTheDocument();
    expect(screen.getByText('A scar across the cheek.')).toBeInTheDocument();
    for (const hidden of [
      'Status',
      'Draft',
      'Belongs to',
      'Not set',
      'Behind the screen',
      'Motivation',
      'Relationships',
      'Rumours',
      'Secret',
      'Published',
      'Visible to players.',
    ]) {
      expect(screen.queryByText(hidden)).not.toBeInTheDocument();
    }
    for (const action of ['Edit', 'Delete', 'New article', 'Publish', 'Change status: Published']) {
      expect(screen.queryByRole('button', { name: action })).not.toBeInTheDocument();
    }
    const modes = screen.getByRole('navigation', { name: 'Campaign modes' });
    expect(within(modes).getByRole('link', { name: 'NPCs' })).toHaveAttribute('aria-current', 'page');
    await expectNoAxeViolations(container);
  });

  it('explains that nothing is published yet', async () => {
    setUp(list, [], { campaign: player });

    expect(await screen.findByText('No NPCs have been revealed yet')).toBeInTheDocument();
    expect(screen.getByText('No NPCs yet.')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });
});

describe('an NPC with a character sheet', () => {
  it('creates one from the article', async () => {
    const { user, calls, router } = setUp(page, [npc()]);

    await user.click(await screen.findByRole('button', { name: 'Create character sheet' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toContain('/campaigns/campaign-1/characters/character-npc'),
    );
    expect(calls).toEqual([{ name: 'startNpcCharacter', variables: { input: { articleId: 'vex' } } }]);
  });

  it('offers a new try when the rules fail to load', async () => {
    const { user } = setUp(page, [npc()], { packFailures: 1 });

    expect(await screen.findByText('The rule system could not be loaded')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('button', { name: 'Create character sheet' })).toBeInTheDocument();
  });

  it('shows the key values with a link to the sheet, which leads back', async () => {
    const { container, user, router } = setUp(page, [npc({ statblock: sheetStatblock })], {
      campaign: { characters: [npcCharacter()] },
    });

    const secrets = await screen.findByRole('region', { name: 'Behind the screen' });
    const link = await within(secrets).findByRole('link', { name: 'Vex' });
    const sheet = screen.getByRole('region', { name: 'Stat block' });
    expect(await within(sheet).findByRole('progressbar', { name: 'Hit Points' })).toHaveAttribute(
      'aria-valuetext',
      '36 of 40',
    );
    expect(sheet).toHaveTextContent('Level 5');
    expect(within(sheet).getByText('VE')).toBeInTheDocument();
    expect(sheet).toHaveTextContent(/Armor Class\D*17/);
    expect(within(sheet).queryByRole('button', { name: 'Damage' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(link);
    expect(await screen.findByRole('link', { name: 'Back to the NPC' })).toHaveAttribute('href', page);
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/characters/character-npc');
  });

  it('keeps the values of a section the plugin moved into the header without an area', async () => {
    const bundle = testBundle('dnd-2024');
    const sheetDefinition = bundle.pack.sheet!;
    const hitPoints = sheetDefinition.sections.find(({ fields }) =>
      fields.some(({ widget }) => widget === 'hit-points'),
    )!;
    const moved = {
      ...bundle,
      pack: {
        ...bundle.pack,
        sheet: {
          ...sheetDefinition,
          header: { hitPoints: hitPoints.id },
          sections: sheetDefinition.sections.map((section) =>
            section === hitPoints ? { ...section, area: undefined } : section,
          ),
        },
      },
    };
    setUp(page, [npc({ statblock: sheetStatblock })], {
      campaign: { characters: [npcCharacter({ rulePlugin: rulePluginFixture(moved) })] },
    });

    const sheet = await screen.findByRole('region', { name: 'Stat block' });
    expect(await within(sheet).findByRole('progressbar', { name: 'Hit Points' })).toBeInTheDocument();
  });

  it('leads to the flow while the sheet is not finished', async () => {
    setUp(page, [npc({ statblock: sheetStatblock })], {
      campaign: { characters: [npcCharacter({ status: 'DRAFT', state: null, calculation: null })] },
    });

    const sheet = await screen.findByRole('region', { name: 'Stat block' });
    expect(await within(sheet).findByText('This character is not finished yet')).toBeInTheDocument();
    expect(within(sheet).getByRole('link', { name: 'Vex' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/characters/character-npc/workflow',
    );
  });

  it('has no character sheet of values besides its own', async () => {
    setUp(page, [npc({ statblock: sheetStatblock })], { campaign: { characters: [npcCharacter()] } });

    expect(await screen.findByRole('region', { name: 'Stat block' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Character sheet' })).not.toBeInTheDocument();
  });

  it('keeps the sheet when the article is saved and can take it away', async () => {
    const { user, calls } = setUp(page, [npc({ statblock: sheetStatblock })], {
      campaign: { characters: [npcCharacter()] },
    });

    const form = await edit(user);
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(calls[0]?.variables.npc).toMatchObject({ statblock: { characterId: 'character-npc', entryId: null } }),
    );

    const again = await edit(user);
    await user.click(await within(again).findByRole('button', { name: 'Remove Vex' }));
    await user.click(within(again).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls[1]?.variables.npc).toMatchObject({ statblock: null }));
  });
});

describe('an NPC of a rule system with a theme', () => {
  const rulePlugin = rulePluginFixture(themed(testBundle('dnd-2024')));

  it('shows the values of its character sheet in the theme', async () => {
    setUp(page, [npc({ statblock: sheetStatblock })], {
      campaign: { rulePlugin, characters: [npcCharacter({ rulePlugin })] },
    });

    const name = await screen.findByRole('link', { name: 'Vex' });
    const hitPoints = await screen.findByRole('progressbar', { name: 'Hit Points' });
    expect(surfaceOf(hitPoints)).toBe(testSurface.dark);
    expect(scopeOf(name)).toBeNull();
  });

  it('keeps the distance between the sections of its character sheet', async () => {
    setUp(page, [npc({ statblock: sheetStatblock })], {
      campaign: { rulePlugin, characters: [npcCharacter({ rulePlugin })] },
    });

    const hitPoints = await screen.findByRole('progressbar', { name: 'Hit Points' });
    const sections = hitPoints.closest('section')!.parentElement!;
    expect(sections.childElementCount).toBeGreaterThan(1);
    const { display, flexDirection, gap } = getComputedStyle(sections);
    expect({ display, flexDirection }).toEqual({ display: 'flex', flexDirection: 'column' });
    expect(gap).not.toBe('');
  });

  it('shows its own stat block in the theme', async () => {
    const data = JSON.stringify({ cr: '1/2', ac: 14, abilities: { str: { score: 13 } } });
    setUp(page, [npc({ statblock: ownStatblock })], {
      campaign: { rulePlugin, statblocks: [statblockFixture({ id: 'statblock-1', data })] },
    });

    const sheet = await screen.findByRole('region', { name: 'Stat block' });
    expect(scopeOf(await within(sheet).findByRole('list', { name: 'Abilities' }))).not.toBeNull();
    expect(scopeOf(within(sheet).getByRole('link', { name: 'Harbour Guard' }))).toBeNull();
  });
});
