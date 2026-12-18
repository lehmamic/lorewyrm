import {
  type CampaignFixture,
  type FixtureApiOptions,
  proposalFixture,
  type SessionFixture,
  sessionFixture,
  sessionPlanFixture,
} from './api-fixtures';

type Input = Record<string, unknown> & { id: string; proposalId?: string; date?: string | null };
type PrepTaskInput = { id: string | null; text: string; isDone: boolean };

const viewerId = 'user-1';

export function createSessionMutations(campaign: CampaignFixture) {
  const calls: { name: string; input: Input }[] = [];
  const failures = new Map<string, string>();
  const deleted = new Map<string, SessionFixture>();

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
            prepTasks: (input.tasks as PrepTaskInput[]).map((task, index) => ({
              __typename: 'PrepTask',
              taskId: task.id ?? `task-${index + 1}`,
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
