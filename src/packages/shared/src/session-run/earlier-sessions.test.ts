import { describe, expect, it } from 'vitest';

import { earlierSessions, type SessionOfCampaign } from './earlier-sessions';

const session = (id: string, date: string | null, sceneIds: (string | null)[], status = 'PLAYED') => ({
  id,
  title: id,
  status,
  date,
  run: { path: sceneIds.map((sceneId) => ({ sceneId })) },
});

const titlesOf = (sessions: readonly SessionOfCampaign[], sceneId = 'gate', runningId = 'running') =>
  earlierSessions(sessions, runningId)
    .get(sceneId)
    ?.map(({ title }) => title);

const running = session('running', '2026-03-01T19:00:00', ['gate'], 'SCHEDULED');

describe('earlierSessions', () => {
  it('lists the played sessions that passed a scene, newest first and the undated last', () => {
    const sessions = [
      running,
      session('old', '2026-01-01T19:00:00', ['gate', 'gate']),
      session('undated', null, ['gate']),
      session('recent', '2026-02-01T19:00:00', [null, 'gate', 'vault']),
    ];

    expect(titlesOf(sessions)).toEqual(['recent', 'old', 'undated']);
    expect(titlesOf(sessions, 'vault')).toEqual(['recent']);
    expect(titlesOf(sessions, 'tower')).toBeUndefined();
  });

  it('leaves out the running session, sessions that were not played and later ones', () => {
    const sessions = [
      session('running', '2026-03-01T19:00:00', ['gate']),
      session('planned', '2026-01-01T19:00:00', ['gate'], 'SCHEDULED'),
      session('later', '2026-04-01T19:00:00', ['gate']),
      { ...session('unrun', '2026-01-01T19:00:00', []), run: null },
    ];

    expect(titlesOf(sessions)).toBeUndefined();
  });

  it('counts the start scene until another scene was entered', () => {
    const startingAt = (articleId: string, sceneIds: (string | null)[]) => ({
      ...session('old', '2026-01-01T19:00:00', sceneIds),
      plan: { startScene: { articleId } },
    });

    expect(titlesOf([running, startingAt('gate', [null])])).toEqual(['old']);
    expect(titlesOf([running, startingAt('gate', ['vault'])])).toBeUndefined();
  });

  it('cannot call a session later when the running one has no date', () => {
    const sessions = [session('running', null, []), session('dated', '2026-04-01T19:00:00', ['gate'])];

    expect(titlesOf(sessions)).toEqual(['dated']);
  });
});
