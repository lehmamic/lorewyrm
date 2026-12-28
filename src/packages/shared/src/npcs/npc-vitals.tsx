import type { FightRules } from '../session-run/fight-rules';
import { type HeldValues, HeldVitals } from '../session-run/held-vitals';
import type { NpcVitalsValue } from './npc-vitals-values';

type NpcVitalsProps = {
  name: string;
  // What the stat block says, used while the game master has set no maximum
  statblockMaximum: number | null;
  vitals: NpcVitalsValue;
  rules: FightRules;
  onChange: (update: (current: NpcVitalsValue) => NpcVitalsValue) => void;
};

function heldOf(vitals: NpcVitalsValue, statblockMaximum: number | null): HeldValues {
  const maximumHitPoints = vitals.maximumHitPoints ?? statblockMaximum;
  return {
    ...vitals,
    maximumHitPoints,
    damage: Math.min(vitals.damage, maximumHitPoints ?? vitals.damage),
  };
}

export function NpcVitals({ name, statblockMaximum, vitals, rules, onChange }: NpcVitalsProps) {
  return (
    <HeldVitals
      name={name}
      held={heldOf(vitals, statblockMaximum)}
      rules={rules}
      onChange={(change) =>
        onChange((current) => {
          const held = heldOf(current, statblockMaximum);
          const next = change(held);
          const isMaximumSet = next.maximumHitPoints !== held.maximumHitPoints;
          return {
            maximumHitPoints: isMaximumSet ? next.maximumHitPoints : current.maximumHitPoints,
            damage: next.damage,
            temporaryHitPoints: next.temporaryHitPoints,
            conditions: next.conditions,
          };
        })
      }
    />
  );
}
