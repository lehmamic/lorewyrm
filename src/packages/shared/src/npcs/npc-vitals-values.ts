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
