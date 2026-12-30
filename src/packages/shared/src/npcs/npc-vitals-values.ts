import { StatblockSourceKind } from '../statblocks/statblock-source';
import type { NpcStatblockChoice } from './npc-draft';

export type NpcVitalsValue = {
  readonly maximumHitPoints: number | null;
  readonly damage: number;
  readonly temporaryHitPoints: number;
  readonly conditions: readonly { readonly entryId: string; readonly level: number }[];
};

export const noVitals: NpcVitalsValue = { maximumHitPoints: null, damage: 0, temporaryHitPoints: 0, conditions: [] };

type SavedVitals = Omit<NpcVitalsValue, 'maximumHitPoints'> & { readonly maximumHitPoints?: number | null };

export function vitalsOf({ maximumHitPoints, damage, temporaryHitPoints, conditions }: SavedVitals): NpcVitalsValue {
  return {
    maximumHitPoints: maximumHitPoints ?? null,
    damage,
    temporaryHitPoints,
    conditions: conditions.map(({ entryId, level }) => ({ entryId, level })),
  };
}

export function hasVitals({ maximumHitPoints, damage, temporaryHitPoints, conditions }: NpcVitalsValue): boolean {
  return maximumHitPoints !== null || damage > 0 || temporaryHitPoints > 0 || conditions.length > 0;
}

export function withoutHarm(vitals: NpcVitalsValue): NpcVitalsValue {
  return { ...noVitals, maximumHitPoints: vitals.maximumHitPoints };
}

// The vitals the game master changes here; those of a character stand on its sheet
export function sheetVitalsOf(
  canEdit: boolean,
  vitals: NpcVitalsValue | null,
  choice: NpcStatblockChoice | null,
): NpcVitalsValue | null {
  const isShown = vitals && choice?.kind !== StatblockSourceKind.Character && (choice || hasVitals(vitals));
  return canEdit && isShown ? vitals : null;
}
