import { useLingui } from '@lingui/react/macro';

export function useRollLabels() {
  const { t } = useLingui();
  const types: Record<string, string> = {
    attack: t`Attack`,
    save: t`Saving throw`,
    check: t`Check`,
    damage: t`Damage`,
    duality: t`Duality roll`,
    'roll-under': t`Roll under`,
    pool: t`Dice pool`,
  };
  const outcomes: Record<string, string> = {
    'critical-success': t`Critical success`,
    success: t`Success`,
    failure: t`Failure`,
    'critical-failure': t`Critical failure`,
  };

  return {
    rollTypeLabel: (type: string) => types[type] ?? type,
    outcomeLabel: (outcome: string) => outcomes[outcome] ?? outcome,
  };
}
