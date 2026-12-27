import { useLingui } from '@lingui/react/macro';
import { type ReactNode, type Ref, useId } from 'react';

import {
  AppThemeScope,
  Button,
  ButtonVariant,
  Field,
  Heading,
  HeadingSize,
  Input,
  Text,
  TextColor,
} from '@lorewyrm/design-system';

import { characterNameMaxLength } from '../../characters/character-name';
import { DetailFields, StepAction, TextFields } from './text-step.styled';

type NameStepProps = {
  name: string;
  error: string | undefined;
  inputRef: Ref<HTMLInputElement>;
  onRename: (name: string) => void;
  pictures: ReactNode;
  player: ReactNode;
  isLeaving: boolean;
  onLeaveAsShell: (() => void) | undefined;
};

export function NameStep(props: NameStepProps) {
  const { name, error, inputRef, onRename, pictures, player, isLeaving, onLeaveAsShell } = props;
  const { t } = useLingui();
  const picturesId = useId();

  return (
    <TextFields>
      <Field
        label={t`What is your character called?`}
        description={t`The character needs a name before you can finish.`}
        error={error}
      >
        <Input
          ref={inputRef}
          value={name}
          maxLength={characterNameMaxLength}
          autoComplete="off"
          onChange={(event) => onRename(event.target.value)}
        />
      </Field>
      {pictures && (
        <DetailFields role="group" aria-labelledby={picturesId}>
          <Heading level={3} size={HeadingSize.Small} id={picturesId}>
            {t`Picture`}
          </Heading>
          <Text color={TextColor.Secondary}>{t`Optional. You can add it later.`}</Text>
          <AppThemeScope>
            <StepAction>{pictures}</StepAction>
          </AppThemeScope>
        </DetailFields>
      )}
      {player && <AppThemeScope>{player}</AppThemeScope>}
      {onLeaveAsShell && (
        <AppThemeScope>
          <StepAction>
            <Button variant={ButtonVariant.Secondary} isLoading={isLeaving} onClick={onLeaveAsShell}>
              {t`Save as empty shell`}
            </Button>
          </StepAction>
        </AppThemeScope>
      )}
    </TextFields>
  );
}
