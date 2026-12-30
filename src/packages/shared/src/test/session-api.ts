import {
  type CampaignFixture,
  type FixtureApiOptions,
  type LootMarkFixture,
  proposalFixture,
  type SessionFixture,
  sessionFixture,
  sessionLogFixture,
  sessionPlanFixture,
  sessionRunFixture,
} from './api-fixtures';

type Input = Record<string, unknown> & { id: string; proposalId?: string; date?: string | null };
type PrepTaskInput = { id: string | null; text: string; isDone: boolean };

type PathStepInput = { id: string | null; sceneId?: string | null; note: string | null };
type FighterInput = { fighterId: string } & Record<string, unknown>;
type CombatantInput = {
  name: string;
  side: string;
  quantity: number;
  entryId: string | null;
  statblockId: string | null;
  npcId: string | null;
};
type SelectionInput = {
  characters: { characterId: string; takesPart: boolean }[];
  combatants: { combatantId: string; quantity: number }[];
  added: CombatantInput[];
};
type FightFixture = NonNullable<SessionFixture['run']>['fights'][number];
type FighterFixture = FightFixture['fighters'][number];

type SessionLog = ReturnType<typeof sessionLogFixture>;

const viewerId = 'user-1';
const sessionLogMutation = /^(add|update|delete|restore|set)SessionLog/;

export function createSessionMutations(
  campaign: CampaignFixture,
  names: Record<string, string> = {},
  hitPoints: Record<string, number> = {},
) {
  const calls: { name: string; input: Input }[] = [];
  const failures = new Map<string, string>();
  const deleted = new Map<string, SessionFixture>();
  const deletedLogs = new Map<string, { sessionId: string; log: SessionLog }>();

  let logCount = 0;

  let stepCount = 0;
  let taskCount = 0;

  let addedCount = 0;
  const removed = new Map<string, FighterFixture>();

  const fighterFixture = (id: string, overrides: Record<string, unknown>): FighterFixture => ({
    __typename: 'Fighter',
    fighterId: id,
    combatantId: null,
    characterId: null,
    entryId: null,
    statblockId: null,
    npcId: null,
    avatarImageId: null,
    number: 1,
    initiative: null,
    initiativeBonus: 2,
    initiativeDice: null,
    maximumHitPoints: null,
    statblockMaximumHitPoints: null,
    damage: 0,
    temporaryHitPoints: 0,
    conditions: [],
    isOut: false,
    hazardId: null,
    npc: null,
    ...overrides,
  });

  // As the server does: as many copies as the encounter has, and removed ones come back
  const withHazards = (fighters: FighterFixture[], encounterId: string, ids: readonly string[] | null) =>
    campaign.encounters
      .find((encounter) => encounter.id === encounterId)!
      .hazards.filter(({ id }) => ids === null || ids.includes(id))
      .reduce((current, { id, name, entryId, quantity, initiative }) => {
        const standing = current.filter((fighter) => fighter.hazardId === id);
        const returning = [...removed.values()]
          .filter((fighter) => fighter.hazardId === id)
          .slice(0, quantity - standing.length);
        const known = [...standing, ...removed.values()].filter((fighter) => fighter.hazardId === id);
        const last = Math.max(0, ...known.map(({ number }) => number as number));
        return [
          ...current,
          ...returning.map((fighter) => ({ ...fighter, isOut: false })),
          ...Array.from({ length: Math.max(0, quantity - standing.length - returning.length) }, (_, index) =>
            fighterFixture(`${id}-${last + index + 1}`, {
              hazardId: id,
              name,
              entryId,
              side: 'ENEMY',
              number: last + index + 1,
              groupKey: `hazard:${id}:${entryId}`,
              maximumHitPoints: hitPoints[entryId] ?? null,
              initiative,
            }),
          ),
        ];
      }, fighters);

  const withCombatant = (fighters: FighterFixture[], id: string, combatant: CombatantInput) => {
    const { name, side, quantity, entryId, statblockId, npcId } = combatant;
    const groupKey = npcId ?? `${entryId ?? statblockId}-${side}`;
    const known = [...fighters, ...removed.values()].filter((fighter) => fighter.groupKey === groupKey);
    const mate = fighters.find((fighter) => fighter.groupKey === groupKey);
    const last = Math.max(0, ...known.map(({ number }) => number as number));

    if (npcId && known.length > 0) {
      return mate ? fighters : [...fighters, { ...known[0]!, isOut: false }];
    }
    return [
      ...fighters,
      ...Array.from({ length: quantity }, (_, index) =>
        fighterFixture(`${id}-${last + index + 1}`, {
          combatantId: id,
          name,
          side,
          entryId,
          statblockId,
          npcId,
          number: last + index + 1,
          groupKey,
          maximumHitPoints: 10,
          initiative: mate?.initiative ?? null,
        }),
      ),
    ];
  };

  const withCharacter = (fighters: FighterFixture[], encounterId: string, id: string) => {
    if (fighters.some(({ characterId }) => characterId === id)) {
      return fighters;
    }
    const { party } = campaign.encounters.find((encounter) => encounter.id === encounterId)!;
    const { name } = party.find(({ characterId }) => characterId === id)!;
    const returning = removed.get(id);
    return [
      ...fighters,
      returning
        ? { ...returning, isOut: false }
        : fighterFixture(id, { characterId: id, name, side: 'PARTY', groupKey: id }),
    ];
  };

  const forget = (fighters: FighterFixture[]) => {
    fighters.forEach(({ fighterId }) => removed.delete(fighterId as string));
    return fighters;
  };

  const withAdded = (fighters: FighterFixture[], added: CombatantInput[]) =>
    added.reduce((current, combatant) => withCombatant(current, `added-${++addedCount}`, combatant), fighters);

  const fightersOf = (encounterId: string, selection: SelectionInput | null) => {
    const { combatants, party } = campaign.encounters.find(({ id }) => id === encounterId)!;
    const prepared = combatants.reduce<FighterFixture[]>((fighters, combatant) => {
      const choice = selection?.combatants.find(({ combatantId }) => combatantId === combatant.id);
      return withCombatant(fighters, combatant.id, { ...combatant, quantity: choice?.quantity ?? combatant.quantity });
    }, []);
    const fighting = party
      .filter(
        ({ characterId, takesPart }) =>
          selection?.characters.find((choice) => choice.characterId === characterId)?.takesPart ?? takesPart,
      )
      .reduce(
        (fighters, { characterId }) => withCharacter(fighters, encounterId, characterId),
        withAdded(prepared, selection?.added ?? []),
      );
    return withHazards(fighting, encounterId, null);
  };

  const withFight = (session: SessionFixture, encounterId: unknown, change: Record<string, unknown>) => ({
    run: sessionRunFixture({
      ...session.run,
      fights: session.run!.fights.map((fight) => (fight.encounterId === encounterId ? { ...fight, ...change } : fight)),
    }),
  });

  const changeLogs = (sessionId: unknown, change: (logs: SessionLog[]) => SessionLog[]) => {
    campaign.sessions = campaign.sessions.map((session) =>
      session.id === sessionId ? { ...session, logs: change(session.logs) } : session,
    );
  };

  const characterOf = (id: unknown) => {
    const name = campaign.characters.find((character) => character.id === id)?.name;
    return name ? { __typename: 'SessionLogCharacter', characterId: id as string, name } : null;
  };

  const applyLog = (name: string, input: Input) => {
    const payload = (sessionLog: SessionLog | undefined) => ({ [name]: { sessionLog, errors: null } });

    if (name === 'addSessionLog') {
      const secret = (input.secret as string | null) || null;
      const log = sessionLogFixture({
        id: `new-log-${++logCount}`,
        kind: input.kind,
        text: input.text,
        secret,
        isSecretReleased: secret ? false : null,
        createdAt: `2026-12-06T08:00:0${logCount}Z`,
        character: characterOf(input.characterId),
      });
      changeLogs(input.sessionId, (logs) => [...logs, log]);
      return payload(log);
    }
    if (name === 'restoreSessionLog') {
      const { sessionId, log } = deletedLogs.get(input.id)!;
      changeLogs(sessionId, (logs) => [...logs, log]);
      return payload(log);
    }
    const session = campaign.sessions.find(({ logs }) => logs.some(({ id }) => id === input.id))!;
    const log = session.logs.find(({ id }) => id === input.id)!;

    if (name === 'deleteSessionLog') {
      deletedLogs.set(input.id, { sessionId: session.id, log });
      changeLogs(session.id, (logs) => logs.filter(({ id }) => id !== input.id));
      return { [name]: { errors: null } };
    }
    const changed: SessionLog = {
      ...log,
      ...(name === 'setSessionLogRelease' && { isReleased: input.isReleased as boolean }),
      ...(name === 'setSessionLogSecretRelease' && { isSecretReleased: input.isReleased as boolean }),
      ...(name === 'updateSessionLog' && {
        kind: input.kind as string,
        text: input.text as string,
        secret: input.secret as string | null,
        character: characterOf(input.characterId),
      }),
    };
    changeLogs(session.id, (logs) => logs.map((other) => (other.id === input.id ? changed : other)));
    return payload(changed);
  };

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
                  sceneName: sceneId ? (names[sceneId] ?? sceneId) : null,
                  isSceneAvailable: true,
                  note,
                },
            ),
          }),
        };
      case 'setSessionNpc': {
        const sceneId = input.sceneId as string;
        const npcId = input.npcId as string;
        const run = sessionRunFixture(session.run ?? {});
        const others = run.npcs.filter((npc) => npc.sceneId !== sceneId || npc.npcId !== npcId);
        const name = names[npcId] ?? npcId;
        return {
          run: {
            ...run,
            npcs: input.isPresent ? [...others, { __typename: 'SessionNpc', sceneId, npcId, name }] : others,
          },
        };
      }
      case 'setSessionCharacterPresence': {
        const characterId = input.characterId as string;
        const run = sessionRunFixture(session.run ?? {});
        const others = run.absentCharacterIds.filter((id) => id !== characterId);
        return { run: { ...run, absentCharacterIds: input.isPresent ? others : [...others, characterId] } };
      }
      case 'changeSessionNotes':
        return { run: sessionRunFixture({ ...session.run, notes: input.notes }) };
      case 'startSessionFight': {
        const encounterId = input.encounterId as string;
        removed.clear();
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
                fighters: fightersOf(encounterId, (input.selection as SelectionInput | null | undefined) ?? null),
                removedFighters: [],
                lootMarks: [],
              },
            ],
          }),
        };
      }
      case 'addSessionFighters': {
        const encounterId = input.encounterId as string;
        const { fighters } = session.run!.fights.find((fight) => fight.encounterId === encounterId)!;
        return withFight(session, encounterId, {
          fighters: forget(
            withHazards(
              withAdded(
                (input.characterIds as string[]).reduce((all, id) => withCharacter(all, encounterId, id), fighters),
                input.combatants as CombatantInput[],
              ),
              encounterId,
              (input.hazardIds as string[] | undefined) ?? [],
            ),
          ),
          removedFighters: [...removed.values()],
        });
      }
      case 'changeSessionFight': {
        const { encounterId, round, activeFighterId } = input;
        const { fighters } = session.run!.fights.find((fight) => fight.encounterId === encounterId)!;
        const states = input.fighters as FighterInput[];
        const removedIds = (input.removedFighterIds as string[] | undefined) ?? [];
        const known = [...fighters, ...removed.values()];
        const listed = states.map((state) => ({
          ...known.find(({ fighterId }) => fighterId === state.fighterId)!,
          ...state,
          conditions: (state.conditions as object[]).map((condition) => ({
            __typename: 'FighterCondition',
            ...condition,
          })),
        }));
        const isListed = (id: unknown) => states.some(({ fighterId }) => fighterId === id);
        fighters
          .filter(({ fighterId }) => removedIds.includes(fighterId as string))
          .forEach((fighter) => removed.set(fighter.fighterId as string, fighter));
        const others = fighters.filter(
          ({ fighterId }) => !isListed(fighterId) && !removedIds.includes(fighterId as string),
        );
        return withFight(session, encounterId, {
          round,
          activeFighterId,
          fighters: [...forget(listed), ...others],
          removedFighters: [...removed.values()],
        });
      }
      case 'markSessionFightLoot': {
        const { lootMarks } = session.run!.fights.find((fight) => fight.encounterId === input.encounterId)!;
        const sent = (input.marks as LootMarkFixture[]).map((mark) => ({ ...mark, __typename: 'LootMark' as const }));
        const keyOf = ({ fighterId, entryId, text, number }: LootMarkFixture) =>
          JSON.stringify([fighterId, entryId, text, number]);
        const kept = new Map([...lootMarks, ...sent].map((mark) => [keyOf(mark), mark]));
        return withFight(session, input.encounterId, {
          lootMarks: [...kept.values()].filter(({ rolls, isHandedOut }) => rolls.length > 0 || isHandedOut),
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
    if (sessionLogMutation.test(field)) {
      return applyLog(field, input);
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
