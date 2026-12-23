import type { ReactNode } from 'react';

import { RarityBadge, type RarityLevel, RarityName } from '@lorewyrm/design-system';

export type EntryRarity = { readonly level: number; readonly name: string };

type RarityProps = { rarity: EntryRarity | null | undefined };

export function EntryRarityName({ rarity, children }: RarityProps & { children: ReactNode }) {
  return rarity ? <RarityName level={rarity.level as RarityLevel}>{children}</RarityName> : children;
}

export function EntryRarityBadge({ rarity }: RarityProps) {
  return rarity ? <RarityBadge level={rarity.level as RarityLevel}>{rarity.name}</RarityBadge> : null;
}
