import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useMemo, useReducer, useState } from 'react';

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
import { changesOf, type CharacterDraft, countRange, type SheetRest, type StepIssue, sum } from '@lorewyrm/plugin-api';

import { useCharacterSheet } from '../character-sheet/use-character-sheet';
import { type ChangeDraftAction, reduceChange } from '../features/change-draft';
import { type ChosenList, sharedOccasions, sharersOf } from '../features/chosen-lists';
import {
  changesBetween,
  joinedPick,
  joinedPicks,
  type NewPicksBudget,
  newPicksBudget,
  picksOf,
  type SelectionChange,
  type ShownList,
  shownLists,
  withChanges,
} from '../features/list-selection';
import { useErrorMessage } from '../feedback/use-error-message';
import { useLocale } from '../i18n/locale-provider';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { PluginDisplaySurface } from '../plugin-display/plugin-display-surface';
import { traceEntries } from '../rule-engine/character-entries';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import type { LoadedRules } from '../rule-engine/rules-boundary';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { ChoiceField } from '../workflows/choices/choice-field';
import { ChoiceHint } from '../workflows/choices/choice-field.styled';
import { JoinedChoiceField } from '../workflows/choices/joined-choice-field';
import { type RuleOptionSettings, StepInputsProvider, useStepInputs, useStepInputsOf } from '../workflows/step-inputs';
import type { WorkflowDraftState } from '../workflows/workflow-draft';
import { ChangeChoiceContent, ChangeChoiceList, ChangeFollowUp } from './change-choice-dialog.styled';
import { ChoiceForm } from './choice-dialog.styled';
import { ChoiceDialogFrame } from './choice-dialog-frame';
import type { ChoiceSaving } from './choice-saving';
import { DialogDetails } from './dialog-details';
import { type Offered, useOfferedChoices } from './use-changeable-choices';
import { useListLabels, useListsName } from './use-lists-name';

type ChangeChoiceDialogProps = Pick<LoadedRules, 'pack' | 'pluginId'> & {
  keptChoices: ChoiceSaving['keptChoices'];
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

type ListFieldProps = ChangeChoiceDialogProps & {
  shown: ShownList;
  allShown: readonly ShownList[];
  offered: Offered;
  opened: CharacterDraft;
  draft: CharacterDraft;
  issues: readonly StepIssue[];
  sheet: ReturnType<typeof useCharacterSheet>;
  dispatch: (action: ChangeDraftAction) => void;
};

function ListField({ shown, allShown, offered, opened, draft, issues, sheet, dispatch, ...props }: ListFieldProps) {
  const { members, followUps } = shown;
  const listLabels = useListLabels();
  const localize = useLocalize();
  const { t } = useLingui();
  const find = useFindEntry(props.pack);
  const former = joinedPicks(members, opened.choices);
  const budget = newPicksBudget(allShown, shown, props.rest, { choices: draft.choices, former: opened.choices });
  const reasonOf = ({ max, sharers }: NewPicksBudget) => {
    const names = listLabels(sharers.map((sharer) => sharer.list));
    if (names === listLabels([shown.list])) {
      return t`${plural(max, {
        one: 'Only # new pick is possible on this occasion.',
        other: 'Only # new picks are possible on this occasion.',
      })}`;
    }
    return t`${plural(max, {
      one: `Only # new pick is possible on this occasion for ${names} together.`,
      other: `Only # new picks are possible on this occasion for ${names} together.`,
    })}`;
  };
  const reason = budget && reasonOf(budget);
  const isHinted =
    budget !== null &&
    budget.sharers[0] === shown &&
    sum(budget.sharers.map((sharer) => countRange(joinedPick(sharer.members).count).max)) > 1;
  const errorOf = (keys: readonly string[]) =>
    issues.find((issue) => issue.choice !== undefined && keys.includes(issue.choice))?.message;
  const { states } = offered;
  const choose = (action: ChangeDraftAction['action'], listed?: ChangeDraftAction['members']) =>
    dispatch({
      action: action.type === 'choose' ? { ...action, states } : action,
      members: listed,
    });
  const field = { character: draft, pack: props.pack, pluginId: props.pluginId, sheet };

  return (
    <ChangeChoiceList>
      {isHinted && <ChoiceHint>{reason}</ChoiceHint>}
      <JoinedChoiceField
        {...field}
        members={members}
        states={states}
        offered={offered.choices}
        startsOpen
        dispatch={(action) => choose(action, members)}
        newPicks={budget ? { former, max: budget.left, reason: reason! } : undefined}
        error={errorOf(members.map((member) => member.key))}
      />
      {followUps.map(({ open, opener, pick }) => {
        const option = opener.choice.type === 'pick' && opener.choice.options?.find(({ id }) => id === pick);
        const name = (option && option.label) || find(pick)?.name;
        return (
          <ChangeFollowUp key={open.key} role="group" aria-label={name ? localize(name) : undefined}>
            <ChoiceField
              {...field}
              open={open}
              startsOpen
              state={states[open.key]}
              error={errorOf([open.key])}
              offered={offered.choices}
              states={states}
              dispatch={(action) => choose(action)}
            />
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
  const [opened] = useState(character);
  const former = useMemo(() => ({ choices: opened.choices, traced: traceEntries(opened, find) }), [find, opened]);
  const [state, dispatch] = useReducer(
    (current: WorkflowDraftState, action: ChangeDraftAction) => reduceChange(current, action, former, find),
    { stepId: lists[0]!.changing[0]!.step.id, name: '', character: opened, startValues: opened.values },
  );
  const [checked, setChecked] = useState<{ character: CharacterDraft; issues: StepIssue[] } | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const { offered, failure, load } = useOfferedChoices({ pack, pluginId, character: state.character, inputs });
  const sheet = useCharacterSheet(pluginId, state.character, true);
  const issues = checked?.character === state.character ? checked.issues : [];
  const draft = { choices: state.character.choices, traced: traceEntries(state.character, find) };
  const shownIn = ({ choices }: Offered) => shownLists(lists, choices, draft, former);
  const shown = offered ? shownIn(offered) : [];
  const openIn = (all: readonly ShownList[]) =>
    all.flatMap(({ members, followUps }) => [...members, ...followUps.map(({ open }) => open)]);
  const otherIssues = issues.filter((issue) => !openIn(shown).some(({ key }) => key === issue.choice));

  const save = async () => {
    const memberKeys = lists.flatMap(({ changing }) => changing.map(({ key }) => key));
    setIsSaving(true);
    setRefusal(null);
    try {
      const current = await load(state.character);
      const offeredKeys = new Set(current.choices.map(({ key }) => key));
      const gaps = new Map(
        lists.filter(({ isGap }) => isGap).flatMap(({ changing }) => changing.map(({ key, choice }) => [key, choice])),
      );
      // An untouched gap is no change. A gap is filled completely, because nothing can be added to it later.
      const changes = changesBetween(opened.choices, state.character.choices, memberKeys, offeredKeys).filter(
        ({ key, selection }) => !gaps.has(key) || picksOf(selection ?? undefined).length > 0,
      );
      if (changes.length === 0) {
        onUnchanged();
        return;
      }
      const changed = { ...state.character, choices: withChanges(character.choices, changes) };
      const found: StepIssue[] = changes.flatMap(({ key, selection }) => {
        const gap = gaps.get(key);
        const min = gap ? countRange(gap.count).min : 0;
        return picksOf(selection ?? undefined).length < min
          ? [
              {
                code: 'missing-choice',
                choice: key,
                message: t`${plural(min, { one: 'Choose # option.', other: 'Choose at least # options.' })}`,
              },
            ]
          : [];
      });
      for (const step of new Set(openIn(shownIn(current)).map((open) => open.step.id))) {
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
            {failure && (
              <Alert
                tone={Tone.Danger}
                role="alert"
                title={t`The options could not be loaded`}
                description={messageOf(failure.error)}
              />
            )}
            {offered
              ? shown.map((one) => (
                  <ListField
                    {...props}
                    key={one.list.id}
                    shown={one}
                    allShown={shown}
                    offered={offered}
                    opened={opened}
                    draft={state.character}
                    issues={issues}
                    sheet={sheet}
                    dispatch={dispatch}
                  />
                ))
              : !failure && <Spinner label={t`Loading`} />}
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

function KeptChoicesForm({ kept, ...props }: ChangeChoiceDialogProps & { kept: string | null | undefined }) {
  const inputs = useStepInputsOf(props.pack, props.ruleOptions, kept);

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
  const restIds = (pack.sheet?.rests ?? []).map(({ id }) => id);
  const isOneBudget = sharersOf(lists, lists[0]!).length === lists.length;
  const occasions = isOneBudget ? sharedOccasions(lists) : lists.flatMap((list) => list.occasions);
  const rests = [...new Map(occasions.map((occasion) => [occasion.rest.id, occasion])).values()];

  // The server refuses a second change of a filled gap, unless a rest allows it.
  const isFinal = lists.every(
    ({ isGap, changing }) =>
      isGap && changing.every(({ choice }) => !changesOf(choice).some(({ at }) => restIds.includes(at))),
  );
  if (isFinal) {
    return t`Your choice applies as soon as you save it. You cannot change it on the sheet afterwards.`;
  }
  if (rest || rests.length === 0) {
    return t`Your new choice applies as soon as you save it.`;
  }
  const names = rests.map(({ rest: { label }, count, feature }) => {
    const name = localize(label);
    if (!isOneBudget || count === null) {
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
  const isFilling = props.lists.every(({ isGap }) => isGap);

  return (
    <ChoiceDialogFrame
      title={isFilling ? t`Choose ${name}` : t`Change ${name}`}
      description={description}
      size={DialogSize.Large}
      onClose={props.onClose}
      onReturnFocus={props.onReturnFocus}
    >
      <DialogDetails>
        {props.keptChoices(props.openedAt, (kept) => (
          <KeptChoicesForm {...props} kept={kept} />
        ))}
      </DialogDetails>
    </ChoiceDialogFrame>
  );
}
