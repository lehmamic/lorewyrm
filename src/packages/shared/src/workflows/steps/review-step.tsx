import { useLingui } from '@lingui/react/macro';

import { Field, Input } from '@dm-tool/design-system';

import { CharacterSheet } from '../../character-sheet/character-sheet';
import { nameError } from '../issues';
import type { StepProps } from './step-props';

const longestName = 120;

export function ReviewStep({ state, issues, pack, pluginId, dispatch }: StepProps) {
  const { t } = useLingui();

  return (
    <>
      <Field
        label={t`Character name`}
        description={t`The character needs a name before you can finish.`}
        error={nameError(issues)}
      >
        <Input
          value={state.name}
          maxLength={longestName}
          autoComplete="off"
          onChange={(event) => dispatch({ type: 'rename', name: event.target.value })}
        />
      </Field>
      <CharacterSheet pack={pack} pluginId={pluginId} character={state.character} headingLevel={3} />
    </>
  );
}
