import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';

import { DicePool } from '@lorewyrm/design-system';
import { sum } from '@lorewyrm/plugin-api';

import { useCanRoll } from '../../rolls/can-roll-context';
import { ValueName } from '../../rule-engine/value-name';
import { boundKey, boundNumber } from '../bind-value';
import { useRollPool } from '../use-roll-pool';
import type { WidgetProps } from './widget-props';

export function PoolWidget({ field, label, source, pluginId, character, pack }: WidgetProps) {
  const { t } = useLingui();
  const canRoll = useCanRoll();
  const { result, isRolling, roll } = useRollPool(pluginId, character);
  const action = field.action;

  if (action?.type !== 'pool') {
    return null;
  }
  const count = Math.max(
    0,
    sum(action.pool.map((key) => boundNumber(`values.${key}`, source) ?? 0)) + (action.bonus ?? 0),
  );
  const { hitOn } = action;
  const hits = result?.successes ?? 0;

  return (
    <DicePool
      label={label}
      shownLabel={
        <ValueName pack={pack} valueKey={boundKey(field.bind)}>
          {label}
        </ValueName>
      }
      count={count}
      countLabel={t`${plural(count, { one: '# die', other: '# dice' })}`}
      rollLabel={t`Roll`}
      isRolling={isRolling}
      onRoll={canRoll ? () => void roll(action) : undefined}
      dice={result?.dice.map((die) => ({ value: die.value, isHit: hitOn !== undefined && die.value >= hitOn }))}
      resultLabel={result ? t`${plural(hits, { one: '# hit', other: '# hits' })}` : undefined}
    />
  );
}
