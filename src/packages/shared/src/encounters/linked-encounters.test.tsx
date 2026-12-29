import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  articleFixture,
  campaignFixture,
  createFixtureApi,
  encounterFixture,
  encounterSceneFixture,
  sessionFixture,
} from '../test/api-fixtures';
import { createEncounterMutations } from '../test/encounter-api';
import { renderApp } from '../test/render-app';

function open(path: string, encounters: ReturnType<typeof encounterFixture>[], viewerRole = 'GAME_MASTER') {
  const viewerCanEdit = viewerRole === 'GAME_MASTER';
  const campaign = campaignFixture({ sessions: [sessionFixture()], encounters, viewerRole, viewerCanEdit });
  const api = createEncounterMutations(campaign, { 'scene-1': 'The gate', 'scene-2': 'The vault' });
  const app = renderApp({
    path: `/campaigns/campaign-1/${path}`,
    fetchGraphQL: createFixtureApi({
      campaigns: [campaign],
      articles: [
        articleFixture({ id: 'scene-1', name: 'The gate', category: 'SCENE', isCampaignArticle: true, viewerCanEdit }),
        articleFixture({ id: 'person-1', name: 'Captain Vex', category: 'PERSON', isCampaignArticle: true }),
      ],
      onMutation: api.onMutation,
    }),
  });

  return { ...app, ...api, campaign, user: userEvent.setup() };
}

describe('LinkedEncounters', () => {
  it('shows the encounters of a scene with their difficulty', async () => {
    const { container } = open('articles/scene-1', [
      encounterFixture({ scenes: [encounterSceneFixture('scene-1', 'The gate')] }),
      encounterFixture({ id: 'encounter-2', title: 'Elsewhere' }),
    ]);

    const linked = await screen.findByRole('list', { name: 'Encounters' });
    expect(within(linked).getAllByRole('listitem')).toHaveLength(1);
    expect(within(linked).getByRole('link', { name: 'Ambush at the docks' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/encounters/encounter-1',
    );
    within(linked).getByRole('button', { name: 'Difficulty: Moderate · 250 XP' }).focus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Difficulty Moderate, 250 XP');
    await expectNoAxeViolations(container);
  });

  const linked = async () =>
    within(await screen.findByRole('list', { name: 'Encounters' })).getByRole('link', { name: 'Ambush at the docks' });

  it('adds an encounter of another scene to this one and takes it out again on undo', async () => {
    const { user, calls, campaign } = open('articles/scene-1', [
      encounterFixture({ scenes: [encounterSceneFixture('scene-2', 'The vault')] }),
    ]);

    expect(await screen.findByText('No encounter here yet.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add an existing encounter' }));
    await user.click(await screen.findByRole('option', { name: /Ambush at the docks.*The vault/ }));
    expect(await linked()).toBeInTheDocument();
    expect(screen.getByText('Added Ambush at the docks here')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(await screen.findByText('No encounter here yet.')).toBeInTheDocument();
    expect(calls.map(({ input }) => [input.sceneId, input.isAssigned])).toEqual([
      ['scene-1', true],
      ['scene-1', false],
    ]);
    expect(campaign.encounters[0]!.scenes.map(({ articleId }) => articleId)).toEqual(['scene-2']);
  });

  it('takes an encounter out of this scene only and brings it back with undo', async () => {
    const scenes = [encounterSceneFixture('scene-1', 'The gate'), encounterSceneFixture('scene-2', 'The vault')];
    const { user, campaign } = open('articles/scene-1', [encounterFixture({ scenes })]);
    const sceneIds = () => campaign.encounters[0]!.scenes.map(({ articleId }) => articleId);

    await user.click(await screen.findByRole('button', { name: 'Remove Ambush at the docks from here' }));

    expect(await screen.findByText('No encounter here yet.')).toBeInTheDocument();
    expect(sceneIds()).toEqual(['scene-2']);
    await waitFor(() => expect(screen.getByRole('region', { name: 'Encounters' })).toHaveFocus());
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(await linked()).toBeInTheDocument();
    expect(sceneIds()).toEqual(['scene-2', 'scene-1']);
  });

  it('moves an encounter from another session and back on undo', async () => {
    const elsewhere = { __typename: 'EncounterSession', sessionId: 'session-2', title: 'Session 2' };
    const { user, calls } = open('sessions/session-1', [encounterFixture({ session: elsewhere })]);

    await user.click(await screen.findByRole('button', { name: 'Add an existing encounter' }));
    await user.click(await screen.findByRole('option', { name: /Ambush at the docks.*Session 2/ }));
    expect(await screen.findByText('Moved Ambush at the docks here')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Undo/ }));

    expect(await screen.findByText('No encounter here yet.')).toBeInTheDocument();
    expect(calls.map(({ input }) => input.sessionId)).toEqual(['session-1', 'session-2']);
  });

  it('says when an encounter could not be added', async () => {
    const { user, failures } = open('articles/scene-1', [encounterFixture()]);
    failures.set('setEncounterScene', 'This encounter does not exist any more.');

    await user.click(await screen.findByRole('button', { name: 'Add an existing encounter' }));
    await user.click(await screen.findByRole('option', { name: /Ambush at the docks/ }));

    expect(await screen.findByText('This encounter does not exist any more.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Undo/ })).not.toBeInTheDocument();
    expect(screen.getByText('No encounter here yet.')).toBeInTheDocument();
  });

  it('attaches and removes an encounter in a session', async () => {
    const { user, calls } = open('sessions/session-1', [encounterFixture()]);

    await user.click(await screen.findByRole('button', { name: 'Add an existing encounter' }));
    await user.click(await screen.findByRole('option', { name: /Ambush at the docks/ }));
    await user.click(await screen.findByRole('button', { name: 'Remove Ambush at the docks from here' }));
    expect(await screen.findByText('Removed Ambush at the docks from here')).toBeInTheDocument();

    expect(calls).toEqual([
      { name: 'linkEncounterToSession', input: { id: 'encounter-1', sessionId: 'session-1' } },
      { name: 'linkEncounterToSession', input: { id: 'encounter-1', sessionId: null } },
    ]);
  });

  it.each([
    ['sessions/session-1', { sceneIds: [], sessionId: 'session-1' }],
    ['articles/scene-1', { sceneIds: ['scene-1'], sessionId: null }],
  ])('creates an encounter that already belongs to %s', async (path, target) => {
    const { user, calls, router } = open(path, [encounterFixture()]);

    await user.click(await screen.findByRole('link', { name: 'New encounter' }));
    const form = await screen.findByRole('form', { name: 'New encounter' });
    expect(within(form).getByRole('textbox', { name: /^Title/ })).toHaveValue('Encounter 2');
    await user.click(within(form).getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/encounters/encounter-2'));
    expect(calls).toMatchObject([{ name: 'createEncounter', input: { title: 'Encounter 2', ...target } }]);
  });

  it('goes back to the session on Cancel', async () => {
    const { user, calls, router } = open('sessions/session-1', []);

    await user.click(await screen.findByRole('link', { name: 'New encounter' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/sessions/session-1'));
    expect(calls).toEqual([]);
  });

  it('does not appear for players', async () => {
    open('articles/scene-1', [encounterFixture({ scenes: [encounterSceneFixture('scene-1', 'The gate')] })], 'PLAYER');

    expect(await screen.findByRole('heading', { level: 2, name: 'The gate' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Encounters' })).not.toBeInTheDocument();
  });

  it('appears only on scenes', async () => {
    const { router } = open('articles/person-1', [encounterFixture()]);
    expect(await screen.findByRole('heading', { level: 2, name: 'Captain Vex' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/npcs/person-1');
    expect(screen.queryByRole('region', { name: 'Encounters' })).not.toBeInTheDocument();
  });
});
