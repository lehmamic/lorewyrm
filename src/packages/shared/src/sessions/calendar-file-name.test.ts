import { describe, expect, it } from 'vitest';

import { calendarFileName } from './calendar-file-name';

describe('calendarFileName', () => {
  it.each([
    ['Session 1', 'Session 1.ics'],
    ['Die Rückkehr: Teil 1/2', 'Die Rückkehr Teil 1 2.ics'],
    ['???', 'session.ics'],
  ])('names the file of %s', (title, name) => {
    expect(calendarFileName(title)).toBe(name);
  });
});
