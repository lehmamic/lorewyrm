import {
  type CampaignFixture,
  type FixtureApiOptions,
  proposalFixture,
  type SessionFixture,
  sessionFixture,
  sessionPlanFixture,
  sessionRunFixture,
} from './api-fixtures';

type Input = Record<string, unknown> & { id: string; proposalId?: string; date?: string | null };
type PrepTaskInput = { id: string | null; text: string; isDone: boolean };

type PathStepInput = { id: string | null; sceneId?: string | null; note: string | null };
type FighterInput = { fighterId: string } & Record<string, unknown>;

const viewerId = 'user-1';

export function createSessionMutations(campaign: CampaignFixture, sceneNames: Record<string, string> = {}) {
  const calls: { name: string; input: Input }[] = [];
  const failures = new Map<string, string>();
  const deleted = new Map<string, SessionFixture>();

  let stepCount = 0;
  let taskCount = 0;

  const fightersOf = (encounterId: string) => {
    const { combatants, party } = campaign.encounters.find(({ id }) => id === encounterId)!;
    const fighter = (id: string, overrides: Record<string, unknown>) => ({
      __typename: 'Fighter',
      fighterId: id,
      combatantId: null,
      characterId: null,
      number: 1,
      initiative: null,
      initiativeBonus: 2,
      maximumHitPoints: null,
      damage: 0,
      conditions: [],
      isOut: false,
      ...overrides,
    });

    return [
      ...combatants.flatMap(({ id, name, side, quantity, entryId, statblockId, npcId }) =>
        Array.from({ length: quantity }, (_, index) =>
          fighter(`${id}-${index + 1}`, {
            combatantId: id,
            name,
            side,
            number: index + 1,
            groupKey: npcId ?? `${entryId ?? statblockId}-${side}`,
            maximumHitPoints: 10,
          }),
        ),
      ),
      ...party
        .filter(({ takesPart }) => takesPart)
        .map(({ characterId, name }) =>
          fighter(characterId, { characterId, name, side: 'PARTY', groupKey: characterId }),
        ),
    ];
  };

  const withFight = (session: SessionFixture, encounterId: unknown, change: Record<string, unknown>) => ({
    run: sessionRunFixture({
      ...session.run,
      fights: session.run!.fights.map((fight) => (fight.encounterId === encounterId ? { ...fight, ...change } : fight)),
    }),
  });

  const apply = (name: string, input: Input, session: SessionFixture): Partial<SessionFixture> => {
    switch (name) {
      case 'renameSession':
        return { title: input.title as string };
      case 'scheduleSession':
        return { status: 'SCHEDULED', date: input.date! };
      case 'clearSessionDate':
      case 'cancelDatePoll':
        return { status: 'DRAFT', date: null };
      case 'markSessionPlayed':
        return { status: 'PLAYED' };
      case 'reopenPlayedSession':
        return { status: 'SCHEDULED' };
      case 'openDatePoll':
        return {
          status: 'DATE_POLL',
          date: null,
          proposals: (input.dates as string[]).map((date, index) =>
            proposalFixture({ proposalId: `proposal-${index + 1}`, date }),
          ),
        };
      case 'reopenDatePoll':
        return { status: 'DATE_POLL' };
      case 'addDateProposal':
      case 'proposeDate':
        return {
          proposals: [...session.proposals, proposalFixture({ proposalId: 'proposal-new', date: input.date })],
        };
      case 'removeDateProposal':
        return { proposals: session.proposals.filter(({ proposalId }) => proposalId !== input.proposalId) };
      case 'fixSessionDate':
        return {
          status: 'SCHEDULED',
          date: session.proposals.find(({ proposalId }) => proposalId === input.proposalId)!.date,
        };
      case 'voteOnDate':
        return {
          proposals: session.proposals.map((proposal) =>
            proposal.proposalId === input.proposalId
              ? {
                  ...proposal,
                  votes: [
                    ...proposal.votes.filter(({ userId }) => userId !== viewerId),
                    ...(input.vote
                      ? [{ __typename: 'SessionVote', userId: viewerId, vote: input.vote as string }]
                      : []),
                  ],
                }
              : proposal,
          ),
        };
      case 'changeSessionPrepTasks':
        return {
          plan: sessionPlanFixture({
            ...session.plan,
            prepTasks: (input.tasks as PrepTaskInput[]).map((task) => ({
              __typename: 'PrepTask',
              taskId: task.id ?? `new-task-${(taskCount += 1)}`,
              text: task.text,
              isDone: task.isDone,
            })),
          }),
        };
      case 'changeSessionScenes': {
        const scene = (articleId: string) => ({ __typename: 'SessionScene', articleId, name: articleId });
        return {
          plan: sessionPlanFixture({
            ...session.plan,
            startScene: input.startSceneId ? scene(input.startSceneId as string) : null,
            expectedScenes: (input.expectedSceneIds as string[]).map(scene),
          }),
        };
      }
      case 'changeSessionPath':
        return {
          run: sessionRunFixture({
            ...session.run,
            path: (input.steps as PathStepInput[]).map(
              ({ id, sceneId, note }) =>
                session.run!.path.find(({ stepId }) => stepId === id) ?? {
                  __typename: 'SessionPathStep',
                  stepId: `step-${++stepCount}`,
                  sceneId: sceneId ?? null,
                  sceneName: sceneId ? (sceneNames[sceneId] ?? sceneId) : null,
                  isSceneAvailable: true,
                  note,
                },
            ),
          }),
        };
      case 'changeSessionNotes':
        return { run: sessionRunFixture({ ...session.run, notes: input.notes }) };
      case 'startSessionFight': {
        const encounterId = input.encounterId as string;
        return {
          run: sessionRunFixture({
            ...session.run,
            fights: [
              ...session.run!.fights.filter((fight) => fight.encounterId !== encounterId),
              {
                __typename: 'SessionFight',
                encounterId,
                round: 0,
                activeFighterId: null,
                endedAt: null,
                fighters: fightersOf(encounterId),
              },
            ],
          }),
        };
      }
      case 'changeSessionFight': {
        const { encounterId, round, activeFighterId } = input;
        const { fighters } = session.run!.fights.find((fight) => fight.encounterId === encounterId)!;
        return withFight(session, encounterId, {
          round,
          activeFighterId,
          fighters: (input.fighters as FighterInput[]).map((state) => ({
            ...fighters.find(({ fighterId }) => fighterId === state.fighterId),
            ...state,
            conditions: (state.conditions as object[]).map((condition) => ({
              __typename: 'FighterCondition',
              ...condition,
            })),
          })),
        });
      }
      case 'endSessionFight':
        return withFight(session, input.encounterId, { endedAt: '2026-12-01T21:00:00Z' });
      case 'reopenSessionFight':
        return withFight(session, input.encounterId, { endedAt: null });
      case 'changeSessionGuestWorld':
        return {
          plan: sessionPlanFixture({
            ...session.plan,
            guestWorld: input.worldId
              ? { __typename: 'SessionGuestWorld', worldId: input.worldId, name: 'Eberron', viewerCanView: true }
              : null,
          }),
        };
      default:
        return {};
    }
  };

  const onMutation: FixtureApiOptions['onMutation'] = (operation, variables) => {
    const name = operation.replace(/^use|Mutation$/g, '');
    const field = name[0]!.toLowerCase() + name.slice(1);
    const input = variables.input as Input;
    calls.push({ name: field, input });
    const message = failures.get(field);

    if (message) {
      return { [field]: { session: null, errors: [{ __typename: 'DomainError', __isError: 'DomainError', message }] } };
    }
    if (field === 'createSession') {
      const session = sessionFixture({
        id: `session-${campaign.sessions.length + 1}`,
        title: input.title,
        date: input.date,
        status: input.date ? 'SCHEDULED' : 'DRAFT',
      });
      campaign.sessions = [...campaign.sessions, session];
      return { [field]: { session, errors: null } };
    }
    if (field === 'deleteSession') {
      deleted.set(
        input.id,
        campaign.sessions.find(({ id }) => id === input.id)!,
      );
      campaign.sessions = campaign.sessions.filter(({ id }) => id !== input.id);
      return { [field]: { id: input.id, errors: null } };
    }
    if (field === 'restoreSession') {
      campaign.sessions = [...campaign.sessions, deleted.get(input.id)!];
    }

    campaign.sessions = campaign.sessions.map((session) =>
      session.id === input.id ? { ...session, ...apply(field, input, session) } : session,
    );
    return { [field]: { session: campaign.sessions.find(({ id }) => id === input.id), errors: null } };
  };

  return { onMutation, calls, failures };
}
