import type { CharacterPlay } from '@lorewyrm/plugin-api';

import type { PlayPatch } from './merge-patch';

export type Points = { max: number; used: number; temporary: number };

export type HitPoints = Points & { key: string };

export type PointsChange = <T extends Points>(points: T) => T;

const temporaryKeyOf = (key: string) => `${key}.temp`;

export function hitPointsOf(key: string, max: number, play: CharacterPlay | undefined): HitPoints {
  return {
    key,
    max,
    used: Math.min(max, play?.used?.[key] ?? 0),
    temporary: play?.values?.[temporaryKeyOf(key)] ?? 0,
  };
}

export function hitPointsPatch({ key, used, temporary }: HitPoints): PlayPatch {
  return { used: { [key]: used || null }, values: { [temporaryKeyOf(key)]: temporary || null } };
}

export function damaged<T extends Points>(points: T, amount: number): T {
  const absorbed = Math.min(points.temporary, amount);

  return {
    ...points,
    used: Math.min(points.max, points.used + amount - absorbed),
    temporary: points.temporary - absorbed,
  };
}

export function healed<T extends Points>(points: T, amount: number): T {
  return { ...points, used: Math.max(0, points.used - amount) };
}

export function withTemporary<T extends Points>(points: T, value: number): T {
  return { ...points, temporary: value };
}

// Temporary hit points do not add up
export function grantedTemporary<T extends Points>(points: T, value: number): T {
  return withTemporary(points, Math.max(points.temporary, value));
}
