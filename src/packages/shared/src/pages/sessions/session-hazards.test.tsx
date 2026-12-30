import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  campaignFixture,
  combatantFixture,
  createFixtureApi,
  encounterCharacterFixture,
  encounterFixture,
  hazardFixture,
  sessionFixture,
  sessionRunFixture,
  statblockFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { createEncounterMutations } from '../../test/encounter-api';
import { ropeEntries } from '../../test/hazard-fixtures';
import { renderApp } from '../../test/render-app';
import { createSessionMutations } from '../../test/session-api';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

const path = '/campaigns/campaign-1/sessions/session-1/run?tab=initiative&encounter=encounter-1';

const slinger = () =>
  hazardFixture({
    id: 'slinger',
    name: 'Stone slinger',
    entryId: 'rope-warden:war-engine:stone-slinger',
    quantity: 2,
    note: 'Aimed at the bridge',
  });
const snare = () => hazardFixture({ id: 'snare', initiative: 25 });

function openFight({ hazards = [slinger(), snare()], combatants = [combatantFixture({ name: 'Cliff marten' })] } = {}) {
  const rulePlugin = rulePluginFixture(testBundle('rope-warden'));
  const campaign = campaignFixture({
    ruleSystem: { __typename: 'RuleSystem', id: 'rope-warden', name: 'Rules' },
    rulePlugin,
    statblocks: [statblockFixture({ name: 'Cliff marten' })],
    encounters: [
      encounterFixture({ combatants, hazards, party: [encounterCharacterFixture({ name: 'Aria', level: 6 })] }),
    ],
    sessions: [sessionFixture({ run: sessionRunFixture() })],
  });
  const sessions = createSessionMutations(campaign, {}, { 'rope-warden:war-engine:stone-slinger': 40 });
  const encounters = createEncounterMutations(campaign);
  const app = renderApp({
    path,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      worlds: [worldFixture()],
      campaigns: [campaign],
      compendium: ropeEntries,
      onMutation: (name, variables) =>
        name.includes('Encounter') ? encounters.onMutation!(name, variables) : sessions.onMutation!(name, variables),
    }),
  });
  const inputs = (name: string) =>
    [...sessions.calls, ...encounters.calls].filter((call) => call.name === name).map(({ input }) => input);

  return { ...app, inputs, campaign, user: userEvent.setup() };
}

const order = () => screen.getByRole('list', { name: 'Order of initiative' });
const hazards = () => within(screen.getByRole('region', { name: 'Hazards and objects' }));
const card = (name: string) =>
  within(document.getElementById(name === 'Stone slinger' ? 'hazard-slinger' : 'hazard-snare')!);

async function startFight(options: Parameters<typeof openFight>[0] = {}) {
  const app = openFight(options);
  await app.user.click(await screen.findByRole('button', { name: 'Start the fight' }));
  await screen.findByRole('list', { name: 'Order of initiative' });
  return app;
}

describe('Hazards in a fight', () => {
  it('shows before the start what comes along, and starts a fight of hazards alone', async () => {
    const { user } = openFight({ combatants: [] });

    const section = await screen.findByRole('region', { name: 'Hazards and objects' });
    expect(within(section).getByText('Aimed at the bridge')).toBeInTheDocument();
    expect(within(section).getByText('Initiative 25')).toBeInTheDocument();
    expect(within(section).getByText('Not in the initiative')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Aria/ }));
    expect(screen.getByRole('button', { name: 'Start the fight' })).toBeEnabled();
  });

  it('shows text, values and rolls open and leaves a waiting hazard out of the order and of the roll', async () => {
    const { user, inputs, container } = await startFight();

    const engine = card('Stone slinger');
    expect(engine.getByText('Aimed at the bridge')).toBeInTheDocument();
    expect(await engine.findByText('60 paces')).toBeVisible();
    expect(await engine.findByRole('button', { name: 'Roll Throw: 1d20+4' })).toBeVisible();
    expect(within(order()).queryByText(/Stone slinger/)).not.toBeInTheDocument();
    expect(within(order()).getByText('Snapping line')).toBeInTheDocument();
    expect(within(order()).getByText('Hazard')).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Roll initiative' }));
    await waitFor(() => expect(inputs('changeSessionFight').length).toBeGreaterThan(0));
    const { fighters } = inputs('changeSessionFight').at(-1) as unknown as {
      fighters: { fighterId: string; initiative: number }[];
    };
    const of = (prefix: string) => fighters.filter(({ fighterId }) => fighterId.startsWith(prefix));
    expect(of('slinger').map(({ initiative }) => initiative)).toEqual([null, null]);
    expect(of('snare').map(({ initiative }) => initiative)).toEqual([25]);
  });

  it('keeps the hit points of each copy and takes it into the initiative and out again', async () => {
    const { user } = await startFight();
    const engine = card('Stone slinger');
    const copies = within(engine.getByRole('list', { name: 'Copies of Stone slinger' }));

    expect(copies.queryByRole('group', { name: /Conditions/ })).not.toBeInTheDocument();
    await user.type(copies.getByRole('spinbutton', { name: 'Damage or healing for Stone slinger 1' }), '6');
    await user.click(copies.getByRole('button', { name: 'Damage Stone slinger 1' }));
    const health = (name: string) => screen.getByRole('progressbar', { name: `Hit points of ${name}` });
    await waitFor(() => expect(health('Stone slinger 1')).toHaveAttribute('aria-valuetext', '34 of 40'));
    expect(health('Stone slinger 2')).toHaveAttribute('aria-valuetext', '40 of 40');

    const initiative = engine.getByRole('spinbutton', { name: 'Initiative of Stone slinger' });
    await user.clear(initiative);
    await user.type(initiative, '30');
    await user.click(engine.getByRole('button', { name: 'Put into the initiative: Stone slinger' }));
    expect(await within(order()).findByText('Stone slinger 1')).toBeInTheDocument();
    expect(health('Stone slinger 1')).toHaveAttribute('aria-valuetext', '34 of 40');
    expect(order()).toContainElement(health('Stone slinger 1'));
    expect(engine.queryByRole('list', { name: 'Copies of Stone slinger' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Start round 1' }));
    expect(await screen.findByText('Round 1 · Stone slinger')).toBeInTheDocument();
    await user.click(engine.getByRole('button', { name: 'Take out of the initiative: Stone slinger' }));
    expect(await screen.findByText('Round 1 · Snapping line')).toBeInTheDocument();
    expect(within(order()).queryByText(/Stone slinger/)).not.toBeInTheDocument();
  });

  it('adds what the encounter got after the start', async () => {
    const { user, inputs, campaign } = openFight({ hazards: [snare()] });
    await user.click(await screen.findByRole('button', { name: 'Start the fight' }));
    await screen.findByRole('list', { name: 'Order of initiative' });
    campaign.encounters = campaign.encounters.map((encounter) => ({ ...encounter, hazards: [snare(), slinger()] }));

    // The level change loads the encounter again, with what was added elsewhere
    await user.click(await card('Snapping line').findByRole('combobox', { name: 'Level of Snapping line' }));
    await user.click(await screen.findByRole('option', { name: 'Levels 9 to 12' }));

    await user.click(await screen.findByRole('button', { name: 'Add to the fight: Stone slinger' }));
    await waitFor(() => expect(inputs('addSessionFighters').at(-1)).toMatchObject({ hazardIds: ['slinger'] }));
    expect(await screen.findByRole('list', { name: 'Copies of Stone slinger' })).toBeInTheDocument();
  });

  it('brings a removed hazard back with Add to the fight', async () => {
    const { user, inputs } = await startFight({ hazards: [slinger()] });
    const engine = card('Stone slinger');

    await user.click(engine.getByRole('button', { name: 'Remove Stone slinger 2 from the fight' }));
    await user.click(await engine.findByRole('button', { name: 'Add to the fight: Stone slinger' }));

    await waitFor(() => expect(inputs('addSessionFighters').at(-1)).toMatchObject({ hazardIds: ['slinger'] }));
    await waitFor(() =>
      expect(engine.queryByRole('button', { name: 'Add to the fight: Stone slinger' })).not.toBeInTheDocument(),
    );
  });

  it('changes the level of the encounter hazard in the running fight', async () => {
    const { user, inputs } = await startFight();
    const trap = card('Snapping line');

    expect(await trap.findByText('Counts now: Levels 5 to 8')).toBeInTheDocument();
    await user.click(trap.getByRole('combobox', { name: 'Level of Snapping line' }));
    await user.click(await screen.findByRole('option', { name: 'Levels 1 to 4' }));

    await waitFor(() =>
      expect(inputs('changeEncounterHazards').at(-1)).toMatchObject({
        hazards: [expect.objectContaining({ id: 'slinger' }), expect.objectContaining({ id: 'snare', level: 1 })],
      }),
    );
    expect(await trap.findByRole('button', { name: 'Roll Harm: 1d6' })).toBeInTheDocument();
  });

  it('stays readable after the fight has ended', async () => {
    const { user } = await startFight();

    await user.click(screen.getByRole('button', { name: 'End fight' }));
    await screen.findByRole('heading', { name: 'This fight has ended' });

    expect(hazards().getByText('Aimed at the bridge')).toBeInTheDocument();
    expect(hazards().getAllByText('40 of 40 hit points')).toHaveLength(2);
    expect(hazards().queryByRole('button', { name: /into the initiative|Add to the fight/ })).not.toBeInTheDocument();
    expect(hazards().queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('shows nothing of this without hazards', async () => {
    await startFight({ hazards: [] });

    expect(screen.queryByRole('region', { name: 'Hazards and objects' })).not.toBeInTheDocument();
    expect(within(order()).queryByText('Hazard')).not.toBeInTheDocument();
  });
});
