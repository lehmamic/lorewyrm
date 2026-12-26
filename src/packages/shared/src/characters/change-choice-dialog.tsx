import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useReducer, useState } from 'react';
import { graphql } from 'react-relay';

import {
  Alert,
  Button,
  ButtonVariant,
  DialogBody,
  DialogFooter,
  DialogSize,
  Spinner,
  Tone,
} from '@lorewyrm/design-system';
import type { CharacterDraft, ChoiceSelection, StepIssue } from '@lorewyrm/plugin-api';

import type { ChangeableChoice } from '../character-sheet/choice-changes-context';
import { useCharacterSheet } from '../character-sheet/use-character-sheet';
import { useErrorMessage } from '../feedback/use-error-message';
import { useLocale } from '../i18n/locale-provider';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { PluginDisplaySurface } from '../plugin-display/plugin-display-surface';
import { useFreshQuery } from '../relay/use-fresh-query';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import type { LoadedRules } from '../rule-engine/rules-boundary';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { ChoiceField } from '../workflows/choices/choice-field';
import { choiceError } from '../workflows/issues';
import { type RuleOptionSettings, StepInputsProvider, useStepInputs, useStepInputsOf } from '../workflows/step-inputs';
import { useStepOptions } from '../workflows/use-step-options';
import { reduceWithEntries, type WorkflowDraftAction, type WorkflowDraftState } from '../workflows/workflow-draft';
import type { changeChoiceDialogQuery } from './__generated__/changeChoiceDialogQuery.graphql';
import { ChangeChoiceContent } from './change-choice-dialog.styled';
import { ChoiceDialog } from './choice-dialog';
import { ChoiceForm } from './choice-dialog.styled';
import { DialogDetails } from './dialog-details';

type ChangeChoiceDialogProps = Pick<LoadedRules, 'pack' | 'pluginId'> & {
  characterId: string;
  character: CharacterDraft;
  ruleOptions: RuleOptionSettings;
  choice: ChangeableChoice;
  isAfterRest: boolean;
  openedAt: number;
  onSave: (selection: ChoiceSelection) => Promise<void>;
  onUnchanged: () => void;
  onClose: () => void;
  onReturnFocus: () => void;
};

function ChangeChoiceForm({
  pack,
  pluginId,
  character,
  choice,
  onSave,
  onUnchanged,
  onClose,
}: ChangeChoiceDialogProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const messageOf = useErrorMessage();
  const host = usePluginHost();
  const entries = useRuleEntries() ?? undefined;
  const inputs = useStepInputs();
  const find = useFindEntry(pack);
  const workflow = pack.workflows!.find(({ kind }) => kind === 'create')!;
  const [state, dispatch] = useReducer(
    (current: WorkflowDraftState, action: WorkflowDraftAction) => reduceWithEntries(current, action, find),
    { stepId: choice.step.id, name: '', character, startValues: character.values },
  );
  const [checked, setChecked] = useState<{ character: CharacterDraft; issues: StepIssue[] } | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const options = useStepOptions(pluginId, workflow.id, choice.step.id, state.character);
  const sheet = useCharacterSheet(pluginId, state.character, true);
  const open = options?.options.choices?.find(({ key }) => key === choice.key) ?? choice;
  const issues = checked?.character === state.character ? checked.issues : [];
  const otherIssues = issues.filter((issue) => issue.choice !== choice.key);

  const save = async () => {
    const selection = state.character.choices[choice.key] ?? {};
    if (JSON.stringify(selection) === JSON.stringify(character.choices[choice.key])) {
      onUnchanged();
      return;
    }
    setIsSaving(true);
    setRefusal(null);
    try {
      const found = await host.validateStep(
        pluginId,
        { workflow: workflow.id, step: choice.step.id, character: state.character, ...inputs },
        { locale, entries },
      );
      setChecked({ character: state.character, issues: found });
      if (found.length === 0) {
        await onSave(selection);
      }
    } catch (error) {
      setRefusal(messageOf(error));
    } finally {
      setIsSaving(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    void save();
  };

  return (
    <ChoiceForm onSubmit={submit} noValidate>
      <DialogBody>
        <PluginDisplay theme={pack.theme} surface={PluginDisplaySurface.Bare}>
          <ChangeChoiceContent>
            {refusal && <Alert tone={Tone.Danger} title={t`This could not be saved`} description={refusal} />}
            {otherIssues.length > 0 && (
              <Alert
                tone={Tone.Warning}
                role="alert"
                title={t`This could not be saved`}
                description={otherIssues.map(({ message }) => message).join(' ')}
              />
            )}
            {options ? (
              <ChoiceField
                open={open}
                state={options.options.states?.[choice.key]}
                error={choiceError(issues, choice.key)}
                character={state.character}
                pack={pack}
                pluginId={pluginId}
                sheet={sheet}
                dispatch={dispatch}
              />
            ) : (
              <Spinner label={t`Loading`} />
            )}
          </ChangeChoiceContent>
        </PluginDisplay>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant={ButtonVariant.Ghost} onClick={onClose}>
          {t`Cancel`}
        </Button>
        <Button type="submit" variant={ButtonVariant.Primary} disabled={!options} isLoading={isSaving}>
          {t`Save`}
        </Button>
      </DialogFooter>
    </ChoiceForm>
  );
}

function ChangeChoiceLoader(props: ChangeChoiceDialogProps) {
  const { character } = useFreshQuery<changeChoiceDialogQuery>(
    graphql`
      query changeChoiceDialogQuery($characterId: ID!) {
        character(id: $characterId) {
          id
          keptChoices
        }
      }
    `,
    { characterId: props.characterId },
    { fetchKey: String(props.openedAt) },
  );
  const inputs = useStepInputsOf(props.pack, props.ruleOptions, character?.keptChoices);

  return (
    <StepInputsProvider value={inputs}>
      <ChangeChoiceForm {...props} />
    </StepInputsProvider>
  );
}

export function ChangeChoiceDialog(props: ChangeChoiceDialogProps) {
  const { t, i18n } = useLingui();
  const localize = useLocalize();
  const { choice, isAfterRest, onClose, onReturnFocus } = props;
  const restNames = new Intl.ListFormat(i18n.locale, { type: 'disjunction' }).format(
    choice.rests.map(({ label }) => localize(label)),
  );
  const name = localize(choice.choice.label ?? { en: choice.choice.id });

  return (
    <ChoiceDialog
      title={t`Change ${name}`}
      description={
        !isAfterRest && choice.rests.length > 0
          ? t`This choice normally changes after: ${restNames}. You can change it now as well.`
          : t`Your new choice applies as soon as you save it.`
      }
      size={DialogSize.Large}
      onClose={onClose}
      onReturnFocus={onReturnFocus}
    >
      <DialogDetails>
        <ChangeChoiceLoader {...props} />
      </DialogDetails>
    </ChoiceDialog>
  );
}
