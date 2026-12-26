import { useLingui } from '@lingui/react/macro';

import type { RollDescription } from '@lorewyrm/plugin-api';

import { useRollLabels } from '../../compendium/use-roll-labels';
import { useLocale } from '../../i18n/locale-provider';
import { localizeDice } from '../../loot/dice-expression';
import { useMeasures } from '../../measures/use-measures';
import { rollableDice } from '../../rolls/described-dice';
import { RollButton } from '../../rolls/roll-button';
import { useShowRoll } from '../../rolls/use-show-roll';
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

export function useActionRolls(action: ShownAction): ActionRolls {
  const { t } = useLingui();
  const measures = useMeasures();
  const { rollTypeLabel } = useRollLabels();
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
      const kind = index === 0 ? t`Damage` : added;
      const note = roll.label && roll.label !== action.name ? measures.text(roll.label) : undefined;
      return { roll, label: distinct(`${of}, ${kind}${note ? ` ${note}` : ''}`), note };
    });

  const lines = action.checks.map(({ roll, damage }): ActionLine => {
    const title = roll.label && roll.label !== action.name ? measures.text(roll.label) : rollTypeLabel(roll.type);
    return {
      title,
      hit: { roll, label: distinct(`${name}, ${title}`) },
      damage: damageRolls(damage, action.checks.length > 1 ? `${name}, ${title}` : name),
    };
  });

  return { lines, damage: damageRolls(action.damage, name) };
}

function Rollable({ roll, label, shown: text }: NamedRoll & { shown: string }) {
  const { locale } = useLocale();
  const showRoll = useShowRoll();
  const shown = localizeDice(text, locale);
  const dice = rollableDice(roll);

  if (dice === null) {
    return <HitText>{shown}</HitText>;
  }
  const Button = roll.alternative ? AlternativeRollButton : RollButton;
  const expression = localizeDice(dice, locale);

  return (
    <Button
      label={label}
      text={shown}
      expression={shown.includes(expression) ? shown : expression}
      onRoll={() => showRoll(roll, label)}
    />
  );
}

export function HitRoll({ roll, label }: NamedRoll) {
  const measures = useMeasures();
  const value = rollValue(roll.type === 'save' ? { ...roll, modifier: undefined } : roll);

  return (
    <RollOutcome>
      <Rollable roll={roll} label={label} shown={measures.text(value)} />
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
          <Rollable roll={roll} label={label} shown={measures.text(roll.text)} />
          {note && <DamageLabel>{note}</DamageLabel>}
        </DamagePart>
      ))}
    </DamageList>
  );
}
