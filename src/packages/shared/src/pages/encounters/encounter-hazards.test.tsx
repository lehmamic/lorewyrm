import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  campaignFixture,
  createFixtureApi,
  encounterCharacterFixture,
  encounterFixture,
  hazardFixture,
} from '../../test/api-fixtures';
import { createEncounterMutations } from '../../test/encounter-api';
import { ropeEntries } from '../../test/hazard-fixtures';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

const list = '/campaigns/campaign-1/encounters';
const page = `${list}/encounter-1`;

const party = () => [
  encounterCharacterFixture({ level: 6 }),
  encounterCharacterFixture({ characterId: 'character-2', name: 'Bram', level: 2, takesPart: false }),
];

function openEncounter(
  hazards: ReturnType<typeof hazardFixture>[] = [],
  { path = page, system = 'rope-warden' as 'rope-warden' | 'dnd-2024' } = {},
) {
  const rulePlugin = rulePluginFixture(testBundle(system));
  const campaign = campaignFixture({
    ruleSystem: { __typename: 'RuleSystem', id: system, name: 'Rules' },
    rulePlugin,
    encounters: [encounterFixture({ party: party(), hazards })],
  });
  const api = createEncounterMutations(campaign);
  const app = renderApp({
    path,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaign],
      compendium: ropeEntries,
      onMutation: api.onMutation,
      onQuery: () => ({ newEncounterParty: party() }),
    }),
  });
  const saved = () =>
    api.calls.filter(({ name }) => name === 'changeEncounterHazards').map(({ input }) => input.hazards as object[]);

  return { ...app, ...api, saved, user: userEvent.setup() };
}

const section = async () => within(await screen.findByRole('region', { name: 'Hazards and objects' }));
const card = async (name: string) => within(await screen.findByRole('listitem', { name }));

async function add(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  const toggle = await screen.findByRole('button', { name: 'Add hazards and objects' });
  if (toggle.getAttribute('aria-expanded') === 'false') {
    await user.click(toggle);
  }
  await user.click(await screen.findByRole('option', { name }));
}

describe('Hazards of an encounter', () => {
  it('adds entries of the types that the rule system names and no others', async () => {
    const { user, saved, container } = openEncounter();

    await (await section()).findByText('No hazard yet. Add traps, hazards or siege weapons.');
    await user.click(await screen.findByRole('button', { name: 'Add hazards and objects' }));
    await screen.findByRole('option', { name: /Snapping line/ });
    expect(screen.getByRole('option', { name: /Stone slinger/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Cross gale/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Hemp line/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Cliff marten/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('option', { name: /Stone slinger/ }));

    await waitFor(() =>
      expect(saved().at(-1)).toEqual([
        {
          id: null,
          name: 'Stone slinger',
          entryId: 'rope-warden:war-engine:stone-slinger',
          quantity: 1,
          note: null,
          initiative: null,
          level: null,
        },
      ]),
    );
    const added = await card('Stone slinger');
    expect((await added.findAllByText('War engine')).length).toBeGreaterThan(0);
    await expectNoAxeViolations(container);
  });

  it('saves quantity, note, initiative and level with the id of the hazard', async () => {
    const { user, saved } = openEncounter([hazardFixture()]);
    const hazard = await card('Snapping line');
    const last = () => saved().at(-1)?.[0];

    await user.click(hazard.getByRole('button', { name: 'One more' }));
    await waitFor(() => expect(last()).toMatchObject({ id: 'hazard-1', quantity: 2 }));

    await user.type(hazard.getByRole('textbox', { name: 'Note on Snapping line' }), 'Behind the door');
    fireEvent.blur(hazard.getByRole('textbox', { name: 'Note on Snapping line' }));
    await waitFor(() => expect(last()).toMatchObject({ id: 'hazard-1', note: 'Behind the door' }));

    await user.click(hazard.getByRole('switch', { name: 'In the initiative: Snapping line' }));
    await waitFor(() => expect(last()).toMatchObject({ initiative: 10 }));
    const initiative = hazard.getByRole('spinbutton', { name: 'Initiative of Snapping line' });
    await user.clear(initiative);
    await user.type(initiative, '17');
    await user.tab();
    await waitFor(() => expect(last()).toMatchObject({ initiative: 17 }));

    await user.click(await hazard.findByRole('combobox', { name: 'Level of Snapping line' }));
    await user.click(await screen.findByRole('option', { name: 'Levels 9 to 12' }));
    await waitFor(() => expect(last()).toMatchObject({ level: 9 }));
    expect(await hazard.findByText('Counts now: Levels 9 to 12')).toBeInTheDocument();

    await user.click(hazard.getByRole('switch', { name: 'In the initiative: Snapping line' }));
    await waitFor(() =>
      expect(last()).toEqual({
        id: 'hazard-1',
        name: 'Snapping line',
        entryId: 'rope-warden:snare:snapping-line',
        quantity: 2,
        note: 'Behind the door',
        initiative: null,
        level: 9,
      }),
    );
  });

  it('shows the values and rolls for the levels of those who take part, and rolls them', async () => {
    const { user } = openEncounter([hazardFixture()]);
    const hazard = await card('Snapping line');

    const toggle = hazard.getByRole('button', { name: 'Text, values and rolls: Snapping line' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);

    // The character who stays at home has level 2, the one who takes part level 6.
    expect(await hazard.findByText('14')).toBeInTheDocument();
    expect(hazard.getByText('Counts now: Levels 5 to 8')).toBeInTheDocument();
    expect(hazard.queryByText('1d6')).not.toBeInTheDocument();
    await user.click(await hazard.findByRole('button', { name: /Harm.*3d6/ }));
    await waitFor(() => expect(hazard.getAllByRole('status').some((one) => one.textContent !== '')).toBe(true));
  });

  it('removes a hazard at once and brings it back with its id', async () => {
    const { user, saved } = openEncounter([hazardFixture({ note: 'Old rope' })]);
    const hazard = await card('Snapping line');
    await screen.findByRole('button', { name: 'Add hazards and objects' });

    await user.click(hazard.getByRole('button', { name: 'Remove Snapping line' }));

    await waitFor(() => expect(saved().at(-1)).toEqual([]));
    expect(screen.getByRole('button', { name: 'Add hazards and objects' })).toHaveFocus();
    const toast = (await screen.findByText('Removed Snapping line')).closest('li')!;
    await user.click(within(toast).getByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(saved().at(-1)).toEqual([expect.objectContaining({ id: 'hazard-1', note: 'Old rope' })]),
    );
  });

  it('has no section when the rule system names no hazards and none are stored', async () => {
    openEncounter([], { system: 'dnd-2024' });

    await screen.findByRole('button', { name: 'Add opponents and allies' });
    await waitFor(() => expect(screen.queryByRole('status', { name: /Loading/ })).not.toBeInTheDocument());
    expect(screen.queryByRole('region', { name: 'Hazards and objects' })).not.toBeInTheDocument();
  });

  it('keeps a stored hazard readable and removable when the rule system no longer has it', async () => {
    openEncounter([hazardFixture({ entryId: 'rope-warden:snare:gone', name: 'Old net', note: 'By the well' })], {
      system: 'dnd-2024',
    });

    const hazard = await card('Old net');
    expect(hazard.getByRole('textbox', { name: 'Note on Old net' })).toHaveValue('By the well');
    expect(hazard.getByRole('button', { name: 'Remove Old net' })).toBeInTheDocument();
    expect(await hazard.findByText('The compendium has no such entry.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add hazards and objects' })).not.toBeInTheDocument();
  });

  it('creates an encounter with its hazards, and the difficulty is asked without them', async () => {
    const { user, calls } = openEncounter([], { path: `${list}/new` });
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    await add(user, /Cross gale/);
    await card('Cross gale');
    await user.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(calls.some(({ name }) => name === 'createEncounter')).toBe(true));
    const { input } = calls.find(({ name }) => name === 'createEncounter')!;
    expect(input.hazards).toEqual([
      expect.objectContaining({ id: null, entryId: 'rope-warden:weather:cross-gale', quantity: 1 }),
    ]);
    expect(input.combatants).toEqual([]);
  });
});
