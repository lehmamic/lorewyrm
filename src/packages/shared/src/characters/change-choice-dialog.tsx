import { plural } from '@lingui/core/macro';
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
import {
  type CharacterDraft,
  type ChoiceState,
  countRange,
  type SheetRest,
  type StepIssue,
} from '@lorewyrm/plugin-api';

import { useCharacterSheet } from '../character-sheet/use-character-sheet';
import { reduceChange } from '../features/change-draft';
import { amountOf, type ChosenList, type PickMember } from '../features/chosen-lists';
import {
  changesBetween,
  followUpsOf,
  joinedPick,
  joinedPicks,
  type SelectionChange,
  selectionOfPicks,
  withChanges,
} from '../features/list-selection';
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
import { ChoiceHint } from '../workflows/choices/choice-field.styled';
import { type RuleOptionSettings, StepInputsProvider, useStepInputs, useStepInputsOf } from '../workflows/step-inputs';
import type { WorkflowDraftAction, WorkflowDraftState } from '../workflows/workflow-draft';
import type { changeChoiceDialogQuery } from './__generated__/changeChoiceDialogQuery.graphql';
import { ChangeChoiceContent, ChangeChoiceList, ChangeFollowUp } from './change-choice-dialog.styled';
import { ChoiceDialog } from './choice-dialog';
import { ChoiceForm } from './choice-dialog.styled';
import { DialogDetails } from './dialog-details';
import { type Offered, useOfferedChoices } from './use-changeable-choices';
import { useListsName } from './use-lists-name';

type ChangeChoiceDialogProps = Pick<LoadedRules, 'pack' | 'pluginId'> & {
  characterId: string;
  character: CharacterDraft;
  ruleOptions: RuleOptionSettings;
  lists: readonly ChosenList[];
  rest: SheetRest | null;
  openedAt: number;
  onSave: (changes: SelectionChange[]) => Promise<void>;
  onUnchanged: () => void;
  onClose: () => void;
  onReturnFocus: () => void;
};

function membersOf(list: ChosenList, offered: Offered): PickMember[] {
  return list.changing.map((member) => {
    const found = offered.choices.find(({ key }) => key === member.key);
    return found?.choice.type === 'pick' ? { ...found, choice: found.choice } : member;
  });
}

function mergedState(
  members: readonly PickMember[],
  states: Offered['states'],
  picked: readonly string[],
): ChoiceState | undefined {
  const found = members.flatMap(({ key }) => states[key] ?? []);
  if (found.length === 0) {
    return undefined;
  }
  const owned = found.flatMap((state) => state.owned ?? []).filter(({ id }) => !picked.includes(id));
  return {
    description: found.find(({ description }) => description !== undefined)?.description,
    options: Object.assign({}, ...found.map(({ options }) => options)) as ChoiceState['options'],
    limits: found.flatMap(({ limits }) => limits ?? []),
    ...(found.some((state) => state.owned) && {
      owned: owned.filter(({ id }, index) => owned.findIndex((other) => other.id === id) === index),
    }),
  };
}

type ListFieldProps = ChangeChoiceDialogProps & {
  list: ChosenList;
  offered: Offered;
  draft: CharacterDraft;
  issues: readonly StepIssue[];
  sheet: ReturnType<typeof useCharacterSheet>;
  dispatch: (action: WorkflowDraftAction) => void;
};

function ListField({ list, offered, draft, issues, sheet, dispatch, ...props }: ListFieldProps) {
  const localize = useLocalize();
  const { t } = useLingui();
  const find = useFindEntry(props.pack);
  const members = membersOf(list, offered);
  const picked = joinedPicks(members, draft.choices);
  const former = joinedPicks(members, props.character.choices);
  const choice = joinedPick(members);
  const { key } = members[0]!;
  const max = amountOf(list, props.rest);
  const reason =
    max === null
      ? null
      : t`${plural(max, {
          one: 'Only # new pick is possible on this occasion.',
          other: 'Only # new picks are possible on this occasion.',
        })}`;
  const errorOf = (keys: readonly string[]) =>
    issues.find((issue) => issue.choice !== undefined && keys.includes(issue.choice))?.message;
  const field = { character: draft, pack: props.pack, pluginId: props.pluginId, sheet, dispatch };

  return (
    <ChangeChoiceList>
      {reason && countRange(choice.count).max > 1 && <ChoiceHint>{reason}</ChoiceHint>}
      <ChoiceField
        {...field}
        open={{ key, choice }}
        selection={picked.length > 0 ? selectionOfPicks(choice, picked) : undefined}
        state={mergedState(members, offered.states, picked)}
        newPicks={max === null ? undefined : { former, max, reason: reason! }}
        error={errorOf(members.map((member) => member.key))}
      />
      {followUpsOf(members, offered.choices, draft.choices, props.character.choices).map(({ open, opener, pick }) => {
        const option = opener.choice.type === 'pick' && opener.choice.options?.find(({ id }) => id === pick);
        const name = (option && option.label) || find(pick)?.name;
        return (
          <ChangeFollowUp key={open.key} role="group" aria-label={name ? localize(name) : undefined}>
            <ChoiceField {...field} open={open} state={offered.states[open.key]} error={errorOf([open.key])} />
          </ChangeFollowUp>
        );
      })}
    </ChangeChoiceList>
  );
}

function ChangeChoiceForm(props: ChangeChoiceDialogProps) {
  const { pack, pluginId, character, lists, onSave, onUnchanged, onClose } = props;
  const { t } = useLingui();
  const { locale } = useLocale();
  const messageOf = useErrorMessage();
  const host = usePluginHost();
  const entries = useRuleEntries() ?? undefined;
  const inputs = useStepInputs();
  const find = useFindEntry(pack);
  const workflow = pack.workflows!.find(({ kind }) => kind === 'create')!;
  const [state, dispatch] = useReducer(
    (current: WorkflowDraftState, action: WorkflowDraftAction) =>
      reduceChange(current, action, lists, character.choices, find),
    { stepId: lists[0]!.changing[0]!.step.id, name: '', character, startValues: character.values },
  );
  const [checked, setChecked] = useState<{ character: CharacterDraft; issues: StepIssue[] } | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const offered = useOfferedChoices({ pack, pluginId, character: state.character, inputs });
  const sheet = useCharacterSheet(pluginId, state.character, true);
  const issues = checked?.character === state.character ? checked.issues : [];
  const shown = offered
    ? lists.flatMap((list) => {
        const members = membersOf(list, offered);
        const followUps = followUpsOf(members, offered.choices, state.character.choices, character.choices);
        return [...members, ...followUps.map(({ open }) => open)];
      })
    : [];
  const otherIssues = issues.filter((issue) => !shown.some(({ key }) => key === issue.choice));

  const save = async () => {
    const memberKeys = lists.flatMap(({ changing }) => changing.map(({ key }) => key));
    const changes = changesBetween(character.choices, state.character.choices, memberKeys);
    if (changes.length === 0) {
      onUnchanged();
      return;
    }
    setIsSaving(true);
    setRefusal(null);
    try {
      const changed = { ...state.character, choices: withChanges(character.choices, changes) };
      const found: StepIssue[] = [];
      for (const step of new Set(shown.map((open) => open.step.id))) {
        const request = { workflow: workflow.id, step, character: changed, ...inputs };
        found.push(...(await host.validateStep(pluginId, request, { locale, entries })));
      }
      setChecked({ character: state.character, issues: found });
      if (found.length === 0) {
        await onSave(changes);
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
            {offered ? (
              lists.map((list) => (
                <ListField
                  {...props}
                  key={list.id}
                  list={list}
                  offered={offered}
                  draft={state.character}
                  issues={issues}
                  sheet={sheet}
                  dispatch={dispatch}
                />
              ))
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
        <Button type="submit" variant={ButtonVariant.Primary} disabled={!offered} isLoading={isSaving}>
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

function useDescription({ pack, lists, rest }: ChangeChoiceDialogProps): string {
  const { t, i18n } = useLingui();
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const occasions = lists.flatMap((list) => list.occasions);
  const rests = [...new Map(occasions.map((occasion) => [occasion.rest.id, occasion])).values()];

  if (rest || rests.length === 0) {
    return t`Your new choice applies as soon as you save it.`;
  }
  const names = rests.map(({ rest: { label }, count, feature }) => {
    const name = localize(label);
    if (lists.length > 1 || count === null) {
      return name;
    }
    const amount = t`${plural(count, { one: '# new pick', other: '# new picks' })}`;
    const source = feature ? find(feature) : null;
    const allowedBy = source ? localize(source.name) : null;
    return allowedBy ? t`${name} (up to ${amount}, ${allowedBy})` : t`${name} (up to ${amount})`;
  });
  const restNames = new Intl.ListFormat(i18n.locale, { type: 'disjunction' }).format(names);

  return t`This choice normally changes after: ${restNames}. You can change it now as well.`;
}

export function ChangeChoiceDialog(props: ChangeChoiceDialogProps) {
  const { t } = useLingui();
  const nameOf = useListsName(props.pack);
  const description = useDescription(props);
  const name = nameOf(props.lists);

  return (
    <ChoiceDialog
      title={t`Change ${name}`}
      description={description}
      size={DialogSize.Large}
      onClose={props.onClose}
      onReturnFocus={props.onReturnFocus}
    >
      <DialogDetails>
        <ChangeChoiceLoader {...props} />
      </DialogDetails>
    </ChoiceDialog>
  );
}
