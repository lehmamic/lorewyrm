import type { CharacterDraft, DerivedStats, LocalizedText } from '@lorewyrm/plugin-api';

export const BoundKind = {
  Value: 'value' as BoundKind,
  Text: 'text' as BoundKind,
  Tags: 'tags' as BoundKind,
  Entries: 'entries' as BoundKind,
  Rolls: 'rolls' as BoundKind,
};
export type BoundKind = 'value' | 'text' | 'tags' | 'entries' | 'rolls';

export type BoundValue =
  | { kind: 'value'; value: number | string }
  | { kind: 'text'; text: LocalizedText }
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

function valueAt(key: string, { character, stats }: BindSource): number | undefined {
  const value = character.play?.values?.[key] ?? stats.values[key] ?? character.values[key];
  return value ?? (key === 'level' ? character.level : undefined);
}

export function bindValue(path: string, source: BindSource): BoundValue | null {
  const { character, stats } = source;
  const [, scope = path, key = ''] = /^([a-zA-Z]+)[.:](.+)$/.exec(path) ?? [];
  switch (scope) {
    case 'values':
      return valueOf(valueAt(key, source));
    case 'texts': {
      const text = stats.texts?.[key];
      return text ? { kind: 'text', text } : null;
    }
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
