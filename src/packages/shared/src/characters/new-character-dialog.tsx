import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useNavigate } from 'react-router';

import { Button, ButtonVariant, DialogBody, DialogFooter, Field, NumberInput } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { characterWorkflowPath } from '../routing/app-path';
import { firstActiveRuleSystem } from '../rule-systems/rule-system-option';
import { RuleSystemSelect } from '../rule-systems/rule-system-select';
import { useStartLevelHint } from '../rule-systems/use-start-level-hint';
import type { newCharacterDialogQuery } from './__generated__/newCharacterDialogQuery.graphql';
import { ChoiceDialog } from './choice-dialog';
import { ChoiceForm } from './choice-dialog.styled';
import { useStartOwnCharacterMutation } from './use-start-own-character-mutation';

function RuleSystemChoice({ onClose }: { onClose: () => void }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const start = useStartOwnCharacterMutation();
  const { ruleSystems } = useLazyLoadQuery<newCharacterDialogQuery>(
    graphql`
      query newCharacterDialogQuery {
        ruleSystems {
          id
          name
          status
          officialSettings
          maxStartLevel
        }
      }
    `,
    {},
  );
  const [ruleSystemId, setRuleSystemId] = useState(() => firstActiveRuleSystem(ruleSystems));
  const system = ruleSystems.find(({ id }) => id === ruleSystemId);
  const maxStartLevel = system?.maxStartLevel ?? 1;
  const [wantedLevel, setWantedLevel] = useState<number | null>(1);
  const startLevel = Math.min(wantedLevel ?? 1, maxStartLevel);
  const startLevelHint = useStartLevelHint(system, startLevel);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const { startOwnCharacter } = await start.execute({ input: { ruleSystemId, startLevel } });
      if (startOwnCharacter.character) {
        void navigate(characterWorkflowPath(null, startOwnCharacter.character.id));
      }
    } catch (error) {
      showError(error);
    }
  };

  return (
    <ChoiceForm onSubmit={(event) => void create(event)}>
      <DialogBody>
        <Field label={t`Rule system`} description={t`The rule system of a character cannot be changed later.`}>
          <RuleSystemSelect systems={ruleSystems} value={ruleSystemId} onValueChange={setRuleSystemId} />
        </Field>
        {maxStartLevel > 1 && (
          <Field label={t`Start level`} description={startLevelHint ?? t`At most level ${maxStartLevel}.`}>
            <NumberInput
              value={wantedLevel === null ? null : startLevel}
              min={1}
              max={maxStartLevel}
              locale={locale}
              decrementLabel={t`Lower level`}
              incrementLabel={t`Higher level`}
              onValueChange={setWantedLevel}
            />
          </Field>
        )}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant={ButtonVariant.Ghost} onClick={onClose}>
          {t`Cancel`}
        </Button>
        <Button type="submit" variant={ButtonVariant.Primary} disabled={!ruleSystemId} isLoading={start.isProcessing}>
          {t`Create character`}
        </Button>
      </DialogFooter>
    </ChoiceForm>
  );
}

export function NewCharacterDialog({ onClose }: { onClose: () => void }) {
  const { t } = useLingui();

  return (
    <ChoiceDialog
      title={t`New character`}
      description={t`The character belongs to you. You can assign it to a campaign at any time.`}
      onClose={onClose}
    >
      <RuleSystemChoice onClose={onClose} />
    </ChoiceDialog>
  );
}
