import type { EntryBadge } from '../../compendium/entry-badge';

export function printCardNote(subtitle: string | null | undefined, badges: readonly EntryBadge[]): string {
  return [subtitle, ...badges.map(({ label }) => label)].filter(Boolean).join(' · ');
}
