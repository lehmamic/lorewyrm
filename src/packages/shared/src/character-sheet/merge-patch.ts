import type { CharacterPlay } from '@lorewyrm/plugin-api';

type JsonObject = { [key: string]: unknown };

export type PlayPatch = {
  [Part in keyof CharacterPlay]?: CharacterPlay[Part] extends string | undefined
    ? string | null
    : CharacterPlay[Part] extends string[] | undefined
      ? string[] | null
      : { [key: string]: unknown } | null;
};

export type PatchOf = (current: CharacterPlay) => PlayPatch;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function merge(target: JsonObject, patch: JsonObject): JsonObject {
  const merged = { ...target };
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === undefined) {
      delete merged[key];
    } else {
      const current = merged[key];
      merged[key] = isObject(value) ? merge(isObject(current) ? current : {}, value) : value;
    }
  }
  return merged;
}

function inverse(target: JsonObject, patch: JsonObject): JsonObject {
  return Object.fromEntries(
    Object.entries(patch).map(([key, value]) => {
      const current = target[key];
      return [key, isObject(value) ? inverse(isObject(current) ? current : {}, value) : (current ?? null)];
    }),
  );
}

export function mergePatch(play: CharacterPlay, patch: PlayPatch): CharacterPlay {
  return merge(play as JsonObject, patch as JsonObject) as CharacterPlay;
}

export function inversePatch(play: CharacterPlay, patch: PlayPatch): PlayPatch {
  return inverse(play as JsonObject, patch as JsonObject);
}
