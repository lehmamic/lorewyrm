import type { HazardRow } from '../hazards/hazard-row';
import { type Fighter, isWaiting } from './fight-order';

export type FightHazard = {
  id: string;
  name: string;
  entryId: string;
  quantity: number;
  note: string | null;
  initiative: number | null;
  level: number | null;
  isInEncounter: boolean;
  standing: readonly Fighter[];
  waiting: readonly Fighter[];
};

// The hazards of the encounter and those of the fight that the encounter has no longer.
export function fightHazards(rows: readonly HazardRow[], fighters: readonly Fighter[]): FightHazard[] {
  const withFighters = (hazard: Omit<FightHazard, 'standing' | 'waiting'>): FightHazard => {
    const standing = fighters.filter(({ hazardId }) => hazardId === hazard.id);
    return { ...hazard, standing, waiting: standing.filter(isWaiting) };
  };
  const prepared = rows.flatMap(({ id, ...row }) => (id === null ? [] : [{ ...row, id, isInEncounter: true }]));
  const known = new Set(prepared.map(({ id }) => id));
  const gone = new Map(
    fighters.flatMap(({ hazardId, entryId, name, initiative }) =>
      hazardId === null || entryId === null || known.has(hazardId)
        ? []
        : [[hazardId, { id: hazardId, name, entryId, initiative }] as const],
    ),
  );

  return [
    ...prepared.map(withFighters),
    ...[...gone.values()].map((hazard) =>
      withFighters({ ...hazard, quantity: 0, note: null, level: null, isInEncounter: false }),
    ),
  ];
}
