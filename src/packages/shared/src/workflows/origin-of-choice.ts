import type { Entry, FindEntry } from '@lorewyrm/plugin-api';

export function originOfChoice(key: string, find: FindEntry): Entry | null {
  const owner = key.slice(0, key.lastIndexOf('#'));
  return owner.includes(':') ? find(owner) : null;
}
