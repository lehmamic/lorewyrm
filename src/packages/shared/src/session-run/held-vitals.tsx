import { useLingui } from '@lingui/react/macro';

import { ConditionMarks } from '../character-sheet/condition-marks';
import type { ConditionRemoval } from '../character-sheet/condition-removal';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { FighterConditions, FighterDetails } from './fight.styled';
import { type Fighter, limitOf, withPoints } from './fight-order';
import type { FightRules } from './fight-rules';
import { FighterVitals } from './fighter-vitals';

export type HeldValues = Pick<Fighter, 'maximumHitPoints' | 'damage' | 'temporaryHitPoints' | 'conditions'>;

type HeldVitalsProps = {
  name: string;
  held: HeldValues;
  rules: FightRules;
  onChange: (change: <T extends HeldValues>(held: T) => T) => void;
  isMaximumFixed?: boolean;
};

function currentConditions({ conditions }: HeldValues, rules: FightRules): HeldValues['conditions'] {
  const of = rules.conditions?.of;
  if (!of) {
    return conditions;
  }
  const saved = new Set(conditions.map(({ entryId }) => entryId));
  const shown = new Set<string>();
  return conditions.flatMap(({ entryId, level }) => {
    const { id } = of(entryId);
    if (shown.has(id) || (id !== entryId && saved.has(id))) {
      return [];
    }
    shown.add(id);
    return [{ entryId: id, level }];
  });
}

function withCondition<T extends HeldValues>(held: T, entryId: string, level: number): T {
  const isKnown = held.conditions.some((condition) => condition.entryId === entryId);

  return {
    ...held,
    conditions:
      level <= 0
        ? held.conditions.filter((condition) => condition.entryId !== entryId)
        : isKnown
          ? held.conditions.map((condition) => (condition.entryId === entryId ? { entryId, level } : condition))
          : [...held.conditions, { entryId, level }],
  };
}

// Hit points and conditions that are no character sheet
export function HeldVitals({ name, held, rules, onChange, isMaximumFixed = false }: HeldVitalsProps) {
  const { t } = useLingui();
  const showUndo = useUndoToast();
  useLoadRuleEntries(held.conditions.map(({ entryId }) => entryId));
  const setCondition = (entryId: string, level: number) =>
    onChange((current) => withCondition({ ...current, conditions: currentConditions(current, rules) }, entryId, level));
  const removeWithUndo = ({ title, entryIds }: ConditionRemoval) => {
    const removed = currentConditions(held, rules).filter(({ entryId }) => entryIds.includes(entryId));
    entryIds.forEach((entryId) => setCondition(entryId, 0));
    showUndo({ title, onUndo: () => removed.forEach(({ entryId, level }) => setCondition(entryId, level)) });
  };

  return (
    <FighterDetails>
      <FighterVitals
        name={name}
        max={held.maximumHitPoints}
        damage={held.damage}
        temporary={held.temporaryHitPoints}
        onChange={(change) => onChange((current) => withPoints(current, change))}
        onMaximumChange={
          isMaximumFixed
            ? undefined
            : (max) =>
                onChange((current) => ({
                  ...current,
                  maximumHitPoints: max,
                  damage: Math.min(limitOf(max), current.damage),
                }))
        }
      />
      {rules.conditions && (
        <FighterConditions>
          <ConditionMarks
            label={t`Conditions of ${name}`}
            active={currentConditions(held, rules)}
            catalog={rules.conditions}
            onChange={setCondition}
            onRemove={removeWithUndo}
          />
        </FighterConditions>
      )}
    </FighterDetails>
  );
}
