import type { Choice, ChoiceChange, Count, PluginManifest } from './v1/schema-types.ts';

export function pluginKey(manifest: Pick<PluginManifest, 'id' | 'version'>): string {
  return `${manifest.id}@${manifest.version}`;
}

export function choiceKey(entryId: string, choiceId: string): string {
  return `${entryId}#${choiceId}`;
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
