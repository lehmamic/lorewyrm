import { LocalDateTime } from '@js-joda/core';
import { describe, expect, it } from 'vitest';

import { groupSessions, openSessions } from './group-sessions';

const now = LocalDateTime.of(2026, 12, 18, 21, 0);

describe('groupSessions', () => {
  it('sorts upcoming sessions soonest first with undated ones last', () => {
    const { upcoming } = groupSessions(
      [
        { id: 'draft', status: 'DRAFT', date: null },
        { id: 'later', status: 'SCHEDULED', date: '2027-01-08T19:00:00' },
        { id: 'poll', status: 'DATE_POLL', date: null },
        { id: 'today', status: 'SCHEDULED', date: '2026-12-18T19:00:00' },
      ],
      now,
    );

    expect(upcoming.map(({ id }) => id)).toEqual(['today', 'later', 'draft', 'poll']);
  });

  it('moves played sessions and passed dates to the past, newest first', () => {
    const { past, upcoming } = groupSessions(
      [
        { id: 'old', status: 'PLAYED', date: '2026-11-06T19:00:00' },
        { id: 'forgotten', status: 'SCHEDULED', date: '2026-12-17T19:00:00' },
        { id: 'early', status: 'PLAYED', date: '2026-12-25T19:00:00' },
      ],
      now,
    );

    expect(past.map(({ id }) => id)).toEqual(['early', 'forgotten', 'old']);
    expect(upcoming).toEqual([]);
  });
});

describe('openSessions', () => {
  it('keeps the order of the list and leaves out what was played, also with a date to come', () => {
    const open = openSessions(
      [
        { id: 'old', status: 'PLAYED', date: '2026-11-06T19:00:00' },
        { id: 'forgotten', status: 'SCHEDULED', date: '2026-12-17T19:00:00' },
        { id: 'draft', status: 'DRAFT', date: null },
        { id: 'early', status: 'PLAYED', date: '2026-12-25T19:00:00' },
        { id: 'next', status: 'SCHEDULED', date: '2026-12-19T19:00:00' },
      ],
      now,
    );

    expect(open.map(({ id }) => id)).toEqual(['next', 'draft', 'forgotten']);
  });
});
