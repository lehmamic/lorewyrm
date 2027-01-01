import { useLingui } from '@lingui/react/macro';

import { Progress, Text, TextSize, Tone } from '@lorewyrm/design-system';
import type { CharacterDraft, PluginPack, SheetField } from '@lorewyrm/plugin-api';

import type { BindSource } from '../bind-value';
import { useExperience } from '../use-experience';
import { AddExperience } from '../widgets/add-experience';
import { ExperiencePoints } from '../widgets/experience-points';
import { LevelName, LevelPoints, LevelRoot, LevelRow } from './level-progress.styled';

type LevelProgressProps = {
  pack: PluginPack;
  field: SheetField;
  label: string;
  source: BindSource;
  character: CharacterDraft;
};

export function LevelProgress({ pack, label, ...props }: LevelProgressProps) {
  const { t } = useLingui();
  const { level, points, start, next, hasNext, reached, needed, add } = useExperience(props);
  const levelName = (level: number) => t`Level ${level}`;

  return (
    <LevelRoot>
      {hasNext && (
        <LevelRow>
          <LevelName>{levelName(level)}</LevelName>
          <Progress
            value={Math.max(0, points - start)}
            max={next - start}
            label={label}
            valueLabel={t`${reached} of ${needed} XP`}
            tone={points >= next ? Tone.Success : Tone.Brand}
          />
          <LevelName>{levelName(level + 1)}</LevelName>
        </LevelRow>
      )}
      <LevelPoints $isBelowBar={hasNext}>
        <ExperiencePoints pack={pack} field={props.field} hasNext={hasNext} reached={reached} needed={needed} />
        {add && <AddExperience label={label} onAdd={add} />}
        {hasNext && points >= next && <Text size={TextSize.Small}>{t`Enough for the next level.`}</Text>}
      </LevelPoints>
    </LevelRoot>
  );
}
