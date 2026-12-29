import { describe, expect, it } from 'vitest';

import { calendarEntriesOf } from './calendar-entries';

const session = (id: string, status: string, date: string | null, proposals: string[] = []) => ({
  id,
  title: id,
  status,
  date,
  proposals: proposals.map((proposed) => ({ date: proposed })),
});

const entriesOf = (...sessions: Parameters<typeof calendarEntriesOf>[0]) =>
  [...calendarEntriesOf(sessions)].map(([day, entries]) => [
    day,
    entries.map(({ sessionId, date, isTentative }) => `${sessionId} ${date.toLocalTime()}${isTentative ? '?' : ''}`),
  ]);

describe('calendarEntriesOf', () => {
  it('puts dated sessions and every proposal of a poll on their days, earliest first', () => {
    expect(
      entriesOf(
        session('late', 'SCHEDULED', '2027-01-08T20:00:00'),
        session('poll', 'DATE_POLL', null, ['2027-01-08T14:00:00', '2027-01-15T19:00:00']),
        session('played', 'PLAYED', '2027-01-01T19:00:00'),
      ),
    ).toEqual([
      ['2027-01-01', ['played 19:00']],
      ['2027-01-08', ['poll 14:00?', 'late 20:00']],
      ['2027-01-15', ['poll 19:00?']],
    ]);
  });

  it('shows no drafts and no proposals of a poll that is over', () => {
    expect(
      entriesOf(
        session('draft', 'DRAFT', null, ['2027-01-08T19:00:00']),
        session('fixed', 'SCHEDULED', '2027-01-15T19:00:00', ['2027-01-08T19:00:00']),
      ),
    ).toEqual([['2027-01-15', ['fixed 19:00']]]);
  });
});
