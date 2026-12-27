import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  articleFixture,
  campaignFixture,
  createFixtureApi,
  encounterFixture,
  sessionFixture,
} from '../test/api-fixtures';
import { createEncounterMutations } from '../test/encounter-api';
import { renderApp } from '../test/render-app';

const sceneOf = (articleId: string, name: string) => ({ __typename: 'EncounterScene', articleId, name });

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

  return { ...app, ...api, user: userEvent.setup() };
}

describe('LinkedEncounters', () => {
  it('shows the encounters of a scene with their difficulty', async () => {
    const { container } = open('articles/scene-1', [
      encounterFixture({ scene: sceneOf('scene-1', 'The gate') }),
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

  it('moves an encounter here and back on undo', async () => {
    const { user, calls } = open('articles/scene-1', [encounterFixture({ scene: sceneOf('scene-2', 'The vault') })]);

    expect(await screen.findByText('No encounter here yet.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add an existing encounter' }));
    await user.click(await screen.findByRole('option', { name: /Ambush at the docks.*The vault/ }));
    expect(await screen.findByRole('link', { name: 'Ambush at the docks' })).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: /Undo/ }));
    expect(await screen.findByText('No encounter here yet.')).toBeInTheDocument();
    expect(calls.map(({ input }) => input.sceneId)).toEqual(['scene-1', 'scene-2']);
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

  it('creates an encounter that already belongs to the session', async () => {
    const { user, calls, router } = open('sessions/session-1', [encounterFixture()]);

    await user.click(await screen.findByRole('button', { name: 'New encounter' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/encounters/encounter-2'));
    expect(calls[0]!.input).toEqual({
      campaignId: 'campaign-1',
      title: 'Encounter 2',
      sceneId: null,
      sessionId: 'session-1',
    });
  });

  it('does not appear for players', async () => {
    open('articles/scene-1', [encounterFixture({ scene: sceneOf('scene-1', 'The gate') })], 'PLAYER');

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
