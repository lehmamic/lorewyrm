import { useLingui } from '@lingui/react/macro';

import { Progress, Text, TextColor, TextSize, Tone } from '@lorewyrm/design-system';
import type { CharacterDraft, SheetField } from '@lorewyrm/plugin-api';

import type { BindSource } from '../bind-value';
import { useExperience } from '../use-experience';
import { AddExperience } from '../widgets/add-experience';
import { LevelName, LevelPoints, LevelRoot, LevelRow } from './level-progress.styled';

type LevelProgressProps = { field: SheetField; label: string; source: BindSource; character: CharacterDraft };

export function LevelProgress({ label, ...props }: LevelProgressProps) {
  const { t } = useLingui();
  const { level, points, start, next, hasNext, reached, needed, add } = useExperience(props);
  const levelName = (level: number) => t`Level ${level}`;
  const text = hasNext ? t`${reached} of ${needed} XP` : t`${reached} XP`;

  return (
    <LevelRoot>
      {hasNext && (
        <LevelRow>
          <LevelName>{levelName(level)}</LevelName>
          <Progress
            value={Math.max(0, points - start)}
            max={next - start}
            label={label}
            valueLabel={text}
            tone={points >= next ? Tone.Success : Tone.Brand}
          />
          <LevelName>{levelName(level + 1)}</LevelName>
        </LevelRow>
      )}
      <LevelPoints $isBelowBar={hasNext}>
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {text}
        </Text>
        {add && <AddExperience label={label} onAdd={add} />}
        {hasNext && points >= next && <Text size={TextSize.Small}>{t`Enough for the next level.`}</Text>}
      </LevelPoints>
    </LevelRoot>
  );
}
