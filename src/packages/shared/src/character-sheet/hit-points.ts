import type { CharacterPlay } from '@lorewyrm/plugin-api';

import type { PlayPatch } from './merge-patch';

export type HitPoints = { key: string; max: number; used: number; temporary: number };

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

export function damaged(hitPoints: HitPoints, points: number): HitPoints {
  const absorbed = Math.min(hitPoints.temporary, points);

  return {
    ...hitPoints,
    used: Math.min(hitPoints.max, hitPoints.used + points - absorbed),
    temporary: hitPoints.temporary - absorbed,
  };
}

export function healed(hitPoints: HitPoints, points: number): HitPoints {
  return { ...hitPoints, used: Math.max(0, hitPoints.used - points) };
}
