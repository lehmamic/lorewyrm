import type { LocalDateTime } from '@js-joda/core';

export const minPollDates = 1;
export const maxPollDates = 10;
export const defaultPollDates = 3;

export type PollRow = { id: number; date: LocalDateTime | null };

function nextFree(rows: readonly PollRow[], freeDates: readonly LocalDateTime[]): LocalDateTime | null {
  return freeDates.find((free) => !rows.some(({ date }) => date?.equals(free))) ?? null;
}

export function addPollRow(rows: readonly PollRow[], freeDates: readonly LocalDateTime[]): PollRow[] {
  const id = Math.max(0, ...rows.map((row) => row.id)) + 1;

  return [...rows, { id, date: nextFree(rows, freeDates) }];
}

export function resizePoll(rows: readonly PollRow[], count: number, freeDates: readonly LocalDateTime[]): PollRow[] {
  let resized = rows.slice(0, count);

  while (resized.length < count) {
    resized = addPollRow(resized, freeDates);
  }

  return resized;
}

export function isDuplicate(rows: readonly PollRow[], index: number): boolean {
  const date = rows[index]?.date;

  return Boolean(date) && rows.slice(0, index).some((row) => row.date?.equals(date!));
}

export function isPollValid(rows: readonly PollRow[]): boolean {
  return (
    rows.length >= minPollDates &&
    rows.length <= maxPollDates &&
    rows.every((row, index) => row.date !== null && !isDuplicate(rows, index))
  );
}
