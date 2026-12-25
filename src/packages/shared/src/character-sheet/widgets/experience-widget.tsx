import { useLingui } from '@lingui/react/macro';

import { Progress, Text, TextColor, TextSize, Tone } from '@lorewyrm/design-system';

import { useExperience } from '../use-experience';
import { AddExperience } from './add-experience';
import { ProgressPanel, ProgressRow, ProgressTitle } from './experience-widget.styled';
import type { WidgetProps } from './widget-props';

export function ExperienceWidget(props: WidgetProps) {
  const { t } = useLingui();
  const { level, points, start, next, hasNext, reached, needed, add } = useExperience(props);
  const { label } = props;

  return (
    <ProgressPanel>
      <ProgressRow>
        <ProgressTitle>{t`Level ${level}`}</ProgressTitle>
        <ProgressRow>
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {hasNext ? t`${reached} of ${needed} XP` : t`${reached} XP`}
          </Text>
          {add && <AddExperience label={label} onAdd={add} />}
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
