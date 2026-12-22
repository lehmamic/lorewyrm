import { useLingui } from '@lingui/react/macro';

import { Progress, Text, TextColor, TextSize, Tone } from '@lorewyrm/design-system';

import { boundKey, boundNumber } from '../bind-value';
import { useSheetPlay } from '../sheet-play';
import { ProgressPanel, ProgressRow, ProgressTitle } from './experience-widget.styled';
import { ValuePopover } from './value-popover';
import type { WidgetProps } from './widget-props';

export function ExperienceWidget({ field, label, source, character }: WidgetProps) {
  const { t, i18n } = useLingui();
  const play = useSheetPlay();
  const key = boundKey(field.bind);
  const level = boundNumber('values.level', source) ?? character.level ?? 1;
  const points = boundNumber(field.bind, source) ?? 0;
  const start = boundNumber(`${field.bind}.current`, source) ?? 0;
  const next = boundNumber(field.max, source);
  const hasNext = next !== null && next > start;
  const reached = i18n.number(points);
  const needed = i18n.number(next ?? 0);

  return (
    <ProgressPanel>
      <ProgressRow>
        <ProgressTitle>{t`Level ${level}`}</ProgressTitle>
        <ProgressRow>
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {hasNext ? t`${reached} of ${needed} XP` : t`${reached} XP`}
          </Text>
          {play && (
            <ValuePopover
              label={t`Add experience`}
              fieldLabel={label}
              value={null}
              submitLabel={t`Add`}
              onSubmit={(added) => play.change({ values: { [key]: Math.max(0, points + added) || null } })}
            />
          )}
        </ProgressRow>
      </ProgressRow>
      {hasNext && (
        <Progress
          value={Math.max(0, points - start)}
          max={next - start}
          label={label}
          valueLabel={t`${reached} of ${needed} XP`}
          tone={points >= next ? Tone.Success : Tone.Brand}
        />
      )}
      {hasNext && points >= next && <Text size={TextSize.Small}>{t`Enough for the next level.`}</Text>}
    </ProgressPanel>
  );
}
