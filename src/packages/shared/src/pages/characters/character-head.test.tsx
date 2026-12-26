import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, characterCampaignFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { deferred } from '../../test/deferred';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const watch = testBundleWithPackEntries('cinder-watch');
const sheet = watch.pack.sheet!;
const withHeader = {
  ...watch,
  pack: { ...watch.pack, sheet: { ...sheet, header: { core: [sheet.sections[0]!.id] } } },
};
const state = JSON.stringify({
  systemId: 'cinder-watch',
  level: 1,
  values: { might: 2, quickness: 1 },
  choices: {},
  entries: [{ id: 'cinder-watch:calling:warden' }],
});

type SetUp = { bundle?: typeof watch; canEdit?: boolean; load?: Promise<void>; campaignSystemId?: string };

function setUp({ bundle = withHeader, canEdit = true, load, campaignSystemId }: SetUp = {}) {
  const rulePlugin = rulePluginFixture(bundle);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      currentCampaign: campaignSystemId ? characterCampaignFixture() : null,
      assignments: [],
      state,
      draft: null,
      ruleSystem: { __typename: 'RuleSystem', id: 'cinder-watch', name: 'Cinder Watch' },
      rulePlugin,
      viewerCanEdit: canEdit,
      viewerCanChangeOwner: Boolean(campaignSystemId),
    }),
  ];
  const { onMutation } = createCharacterMutations(characters, JSON.parse(state), rulePlugin);
  const app = renderApp({
    path: campaignSystemId ? '/campaigns/campaign-1/characters/character-1' : '/characters/character-1',
    createPluginHost: () => {
      const host = createTestPluginHost([bundle]);
      return { ...host, load: async (loaded) => load?.then(() => host.load(loaded)) ?? host.load(loaded) };
    },
    fetchGraphQL: createFixtureApi({
      characters,
      campaigns: [
        campaignFixture({
          ruleSystem: { __typename: 'RuleSystem', id: campaignSystemId ?? 'cinder-watch', name: 'Rules of the table' },
        }),
      ],
      onMutation,
    }),
  });

  return { ...app, user: userEvent.setup() };
}

const names = () => screen.queryAllByRole('heading', { level: 1 }).map((heading) => heading.textContent);
const sectionName = sheet.sections[0]!.label.en;

describe('head of the character page', () => {
  it('has one name while the rules load and after', async () => {
    const rules = deferred<void>();
    setUp({ load: rules.promise });

    expect(await screen.findByRole('status', { name: 'Loading the rule system' })).toBeInTheDocument();
    expect(names()).toEqual(['Aria']);
    expect(screen.getByRole('button', { name: 'Actions for Aria' })).toBeInTheDocument();

    rules.resolve();

    expect(await screen.findByRole('region', { name: sectionName })).toBeInTheDocument();
    expect(names()).toEqual(['Aria']);
    expect(screen.getAllByRole('button', { name: 'Actions for Aria' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Edit name, avatar and cover' })).toHaveLength(1);
  });

  it('has one name for a plugin without a header', async () => {
    setUp({ bundle: watch });

    expect(await screen.findByRole('region', { name: sectionName })).toBeInTheDocument();
    expect(names()).toEqual(['Aria']);
  });

  it('has one name and no sheet in a campaign with another rule system', async () => {
    setUp({ campaignSystemId: 'reed-ferry' });

    expect(await screen.findByText('This character belongs to another rule system')).toBeInTheDocument();
    expect(names()).toEqual(['Aria']);
    expect(screen.getAllByRole('button', { name: 'Actions for Aria' })).toHaveLength(1);
    expect(screen.queryByRole('status', { name: 'Loading the rule system' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: sectionName })).not.toBeInTheDocument();
  });

  it('opens the dialog for the pictures with the pen and gives it the focus back', async () => {
    const { user, container } = setUp();
    await screen.findByRole('region', { name: sectionName });
    const pen = screen.getByRole('button', { name: 'Edit name, avatar and cover' });
    await expectNoAxeViolations(container);

    await user.click(pen);
    const dialog = await screen.findByRole('dialog', { name: 'Name, avatar and cover' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(pen).toHaveFocus());
  });

  it('opens the same dialog from the menu', async () => {
    const { user } = setUp();
    await screen.findByRole('region', { name: sectionName });

    await user.click(screen.getByRole('button', { name: 'Actions for Aria' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Name, avatar and cover…' }));

    expect(await screen.findAllByRole('dialog', { name: 'Name, avatar and cover' })).toHaveLength(1);
  });

  it.each([
    ['Change player…', 'Change the player of Aria'],
    ['Copy to another campaign…', 'Copy Aria to another campaign'],
  ])('keeps the dialog of "%s" open when the rules arrive', async (item, title) => {
    const rules = deferred<void>();
    const { user } = setUp({ load: rules.promise, campaignSystemId: 'cinder-watch' });
    await screen.findByRole('status', { name: 'Loading the rule system' });

    await user.click(screen.getByRole('button', { name: 'Actions for Aria' }));
    await user.click(await screen.findByRole('menuitem', { name: item }));
    const dialog = await screen.findByRole('dialog', { name: title });
    rules.resolve();

    expect(await screen.findByRole('region', { name: sectionName, hidden: true })).toBeInTheDocument();
    expect(dialog).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.getByRole('button', { name: 'Actions for Aria' })).toHaveFocus());
  });

  it.each([
    ['pen', 'Edit name, avatar and cover'],
    ['menu', 'Actions for Aria'],
  ])('gives the focus to the %s of the new head when the rules arrive behind the dialog', async (_, control) => {
    const rules = deferred<void>();
    const { user } = setUp({ load: rules.promise });
    await screen.findByRole('status', { name: 'Loading the rule system' });

    await user.click(screen.getByRole('button', { name: control }));
    const item = screen.queryByRole('menuitem', { name: 'Name, avatar and cover…' });
    if (item) {
      await user.click(item);
    }
    const dialog = await screen.findByRole('dialog', { name: 'Name, avatar and cover' });
    rules.resolve();
    await screen.findByRole('region', { name: sectionName, hidden: true });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.getByRole('button', { name: control })).toHaveFocus());
  });

  it('has no pen for someone who may not edit', async () => {
    setUp({ canEdit: false });

    expect(await screen.findByRole('region', { name: sectionName })).toBeInTheDocument();
    expect(names()).toEqual(['Aria']);
    expect(screen.queryByRole('button', { name: 'Edit name, avatar and cover' })).not.toBeInTheDocument();
  });
});
