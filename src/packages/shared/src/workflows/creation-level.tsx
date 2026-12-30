import { useLingui } from '@lingui/react/macro';

import { Progress, ProgressSize, Text } from '@lorewyrm/design-system';

import { CreationLevelRow } from './creation-level.styled';

export function CreationLevel({ id, level, startLevel }: { id: string; level: number; startLevel: number }) {
  const { t } = useLingui();
  const text = t`Level ${level} of ${startLevel}`;

  return (
    <CreationLevelRow>
      <Text id={id}>{text}</Text>
      <Progress
        value={level}
        max={startLevel}
        size={ProgressSize.Small}
        label={t`Levels of the creation`}
        valueLabel={text}
      />
    </CreationLevelRow>
  );
}
