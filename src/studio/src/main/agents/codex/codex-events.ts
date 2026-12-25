import { type Fields, objectOf, parseObject, textOf } from '../json-fields';

export const failurePatterns = {
  login: /not logged in|log out and sign in again|401 unauthorized/i,
  usedUp: /usage limit|spend limit/i,
};

export const eventsOf = (out: string): Fields[] =>
  out
    .split('\n')
    .map(parseObject)
    .filter((event) => event !== null);

export function lastMessageOf(events: readonly Fields[]): string {
  const items = events.filter(({ type }) => type === 'item.completed').map(({ item }) => objectOf(item));
  return textOf(items.filter(({ type }) => type === 'agent_message').at(-1)?.text).trim();
}

export const hasFailedTurn = (events: readonly Fields[]): boolean => events.some(({ type }) => type === 'turn.failed');

export const problemsOf = (events: readonly Fields[]): string[] =>
  events.filter(({ type }) => type === 'turn.failed' || type === 'error').map((event) => JSON.stringify(event));
