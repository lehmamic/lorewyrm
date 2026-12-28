import { parseLocalDateTime } from '../relay/scalars';
import { SessionStatus } from '../sessions/session-status';

export type SessionOfCampaign = {
  readonly id: string;
  readonly title: string;
  readonly status: string;
  readonly date?: string | null;
  readonly run?: { readonly path: readonly { readonly sceneId?: string | null }[] } | null;
};

export type EarlierSession = { id: string; title: string };

const dateOf = ({ date }: SessionOfCampaign) => (date ? parseLocalDateTime(date) : null);

// Sessions without a date come last.
function newestFirst(left: SessionOfCampaign, right: SessionOfCampaign): number {
  const [first, second] = [dateOf(left), dateOf(right)];

  return first && second ? second.compareTo(first) : Number(!first) - Number(!second);
}

export function earlierSessions(
  sessions: readonly SessionOfCampaign[],
  runningId: string,
): ReadonlyMap<string, readonly EarlierSession[]> {
  const running = sessions.find(({ id }) => id === runningId);
  const runningDate = running ? dateOf(running) : null;
  const byScene = new Map<string, EarlierSession[]>();

  sessions
    .filter((session) => {
      const date = dateOf(session);

      return (
        session.status === SessionStatus.Played &&
        session.id !== runningId &&
        !(date && runningDate && date.isAfter(runningDate))
      );
    })
    .sort(newestFirst)
    .forEach(({ id, title, run }) => {
      const sceneIds = new Set((run?.path ?? []).flatMap(({ sceneId }) => (sceneId ? [sceneId] : [])));
      sceneIds.forEach((sceneId) => byScene.set(sceneId, [...(byScene.get(sceneId) ?? []), { id, title }]));
    });

  return byScene;
}
