import type { CharacterDraft, DerivedStats } from '@dm-tool/system-api';

export const BoundKind = {
  Value: 'value' as BoundKind,
  Tags: 'tags' as BoundKind,
  Entries: 'entries' as BoundKind,
  Rolls: 'rolls' as BoundKind,
};
export type BoundKind = 'value' | 'tags' | 'entries' | 'rolls';

export type BoundValue =
  | { kind: 'value'; value: number | string }
  | { kind: 'tags'; tags: string[] }
  | { kind: 'entries'; type: string }
  | { kind: 'rolls' };

export type BindSource = { character: CharacterDraft; stats: DerivedStats };

function valueOf(value: unknown): BoundValue | null {
  return typeof value === 'number' || typeof value === 'string' ? { kind: 'value', value } : null;
}

function dataAt(path: string, data: unknown): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (current, key) =>
        current !== null && typeof current === 'object' && Object.hasOwn(current, key)
          ? (current as Record<string, unknown>)[key]
          : undefined,
      data,
    );
}

export function bindValue(path: string, { character, stats }: BindSource): BoundValue | null {
  const [, scope = path, key = ''] = /^([a-zA-Z]+)[.:](.+)$/.exec(path) ?? [];
  switch (scope) {
    case 'values':
      return valueOf(character.play?.values?.[key] ?? stats.values[key] ?? character.values[key]);
    case 'resources':
      return valueOf(stats.resources?.[key]?.max);
    case 'data':
      return valueOf(dataAt(key, character.data));
    case 'entries':
      return key ? { kind: 'entries', type: key } : null;
    case 'tags':
      return { kind: 'tags', tags: stats.tags ?? [] };
    case 'rolls':
      return { kind: 'rolls' };
    default:
      return null;
  }
}

export function boundNumber(path: string | undefined, source: BindSource): number | null {
  const bound = path === undefined ? null : bindValue(path, source);
  return bound?.kind === 'value' && typeof bound.value === 'number' ? bound.value : null;
}

export function boundKey(path: string): string {
  return path.slice(path.indexOf('.') + 1);
}
