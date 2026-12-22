import { RarityLevel } from '../components/data-display/rarity-level';

const rarityColors = {
  [RarityLevel.One]: 'var(--rarity-1)',
  [RarityLevel.Two]: 'var(--rarity-2)',
  [RarityLevel.Three]: 'var(--rarity-3)',
  [RarityLevel.Four]: 'var(--rarity-4)',
  [RarityLevel.Five]: 'var(--rarity-5)',
  [RarityLevel.Six]: 'var(--rarity-6)',
} as Record<RarityLevel, string>;

export function rarityColor(level: RarityLevel): string {
  return rarityColors[level];
}

export function raritySoft(level: RarityLevel): string {
  return `color-mix(in srgb, ${rarityColors[level]} 14%, transparent)`;
}
