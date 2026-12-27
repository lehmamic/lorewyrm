import { useLingui } from '@lingui/react/macro';

import type { RollDescription } from '@lorewyrm/plugin-api';

import { useRollLabels } from '../../compendium/use-roll-labels';
import { useLocale } from '../../i18n/locale-provider';
import { localizeDice } from '../../loot/dice-expression';
import { useMeasures } from '../../measures/use-measures';
import { DescribedRoll } from '../../rolls/described-roll';
import type { ShownAction } from '../actions';
import { isImpossible, rollValue } from '../roll-circumstance';
import { RollMark } from '../roll-mark';
import { RollOutcome } from '../sheet-field.styled';
import {
  AlternativeRollButton,
  DamageJoiner,
  DamageLabel,
  DamageList,
  DamagePart,
  HitText,
} from './action-rolls.styled';
import { missingValue } from './widget-props';

export type NamedRoll = { roll: RollDescription; label: string; note?: string };

export type ActionLine = { title: string; hit: NamedRoll; damage: NamedRoll[] };

export type ActionRolls = { lines: ActionLine[]; damage: NamedRoll[] };

export function useCheckTitle(): (action: ShownAction, roll: RollDescription) => string {
  const measures = useMeasures();
  const { rollTypeLabel } = useRollLabels();

  return (action, roll) =>
    roll.label && roll.label !== action.name ? measures.text(roll.label) : rollTypeLabel(roll.type);
}

export function useActionRolls(action: ShownAction, isEffect = false): ActionRolls {
  const { t } = useLingui();
  const measures = useMeasures();
  const checkTitle = useCheckTitle();
  const name = measures.text(action.name);
  const counts = new Map<string, number>();

  const distinct = (label: string): string => {
    const count = (counts.get(label) ?? 0) + 1;
    counts.set(label, count);
    return count > 1 ? `${label} ${count}` : label;
  };

  const damageRolls = (damage: readonly RollDescription[], of: string): NamedRoll[] =>
    damage.map((roll, index) => {
      const added = roll.alternative ? t`Alternative damage` : t`Added damage`;
      const addedEffect = roll.alternative ? t`Alternative effect` : t`Added effect`;
      const first = isEffect ? t`Effect` : t`Damage`;
      const other = isEffect ? addedEffect : added;
      const kind = index === 0 ? first : other;
      const note = roll.label && roll.label !== action.name ? measures.text(roll.label) : undefined;
      return { roll, label: distinct(`${of}, ${kind}${note ? ` ${note}` : ''}`), note };
    });

  const lines = action.checks.map(({ roll, damage }): ActionLine => {
    const title = checkTitle(action, roll);
    return {
      title,
      hit: { roll, label: distinct(`${name}, ${title}`) },
      damage: damageRolls(damage, action.checks.length > 1 ? `${name}, ${title}` : name),
    };
  });

  return { lines, damage: damageRolls(action.damage, name) };
}

function ActionRoll({ roll, label, shown }: NamedRoll & { shown: string }) {
  const { locale } = useLocale();

  return (
    <DescribedRoll
      roll={roll}
      label={label}
      shown={shown}
      as={roll.alternative ? AlternativeRollButton : undefined}
      fallback={<HitText>{localizeDice(shown, locale)}</HitText>}
    />
  );
}

export function HitRoll({ roll, label }: NamedRoll) {
  const measures = useMeasures();
  const value = rollValue(roll.type === 'save' ? { ...roll, modifier: undefined } : roll);

  return (
    <RollOutcome>
      <ActionRoll roll={roll} label={label} shown={measures.text(value)} />
      <RollMark circumstance={roll.circumstance} />
    </RollOutcome>
  );
}

type DamageRollsProps = { damage: readonly NamedRoll[]; circumstance?: RollDescription['circumstance'] };

export function DamageRolls({ damage, circumstance }: DamageRollsProps) {
  const { t } = useLingui();
  const measures = useMeasures();

  if (damage.length === 0) {
    return null;
  }
  if (isImpossible(circumstance)) {
    return <HitText>{missingValue}</HitText>;
  }
  return (
    <DamageList>
      {damage.map(({ roll, label, note }, index) => (
        <DamagePart key={roll.id}>
          {index > 0 && <DamageJoiner>{roll.alternative ? t({ message: 'or', context: 'damage' }) : '+'}</DamageJoiner>}
          <ActionRoll roll={roll} label={label} shown={measures.text(roll.text)} />
          {note && <DamageLabel>{note}</DamageLabel>}
        </DamagePart>
      ))}
    </DamageList>
  );
}
