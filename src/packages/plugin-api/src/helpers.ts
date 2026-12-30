import type { Choice, ChoiceChange, Count, PluginManifest } from './v1/schema-types.ts';

export function pluginKey(manifest: Pick<PluginManifest, 'id' | 'version'>): string {
  return `${manifest.id}@${manifest.version}`;
}

export function choiceKey(entryId: string, choiceId: string, pick = 1): string {
  return pickKey(`${entryId}#${choiceId}`, pick);
}

export function pickKey(base: string, pick: number): string {
  return pick > 1 ? `${base}@${pick}` : base;
}

// What the first pick brings has the number of the pick around it.
export function pickWithin(around: number, pick: number): number {
  return pick === 1 ? around : pick;
}

export function splitPickKey(key: string): { base: string; pick: number } {
  const [, base = key, pick = '1'] = /^(.+#[^@]+)@([0-9]+)$/.exec(key) ?? [];
  return { base, pick: Number(pick) };
}

export function numberedPicks(ids: readonly string[]): { id: string; pick: number }[] {
  return ids.map((id, index) => ({ id, pick: ids.slice(0, index).filter((other) => other === id).length + 1 }));
}

export function countRange(count: Count): { min: number; max: number } {
  return typeof count === 'number' ? { min: count, max: count } : count;
}

export function changesOf(choice: Choice): readonly ChoiceChange[] {
  return choice.type === 'pick' ? (choice.changes ?? choice.changeAt?.map((at) => ({ at })) ?? []) : [];
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
