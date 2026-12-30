import { useLingui } from '@lingui/react/macro';
import { Repeat } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { toast, Tone } from '@lorewyrm/design-system';
import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { type ChoiceChangeRequest, ChoiceChangesProvider } from '../character-sheet/choice-changes-context';
import { type ChosenList, chosenLists, listAtRest, withSharers } from '../features/chosen-lists';
import { reversedChanges, type SelectionChange } from '../features/list-selection';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import type { MutationQueue } from '../relay/use-mutation-queue';
import type { LoadedRules } from '../rule-engine/rules-boundary';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { type RuleOptionSettings, useStepInputsOf } from '../workflows/step-inputs';
import { ChangeChoiceDialog } from './change-choice-dialog';
import { type AddedEntry, characterDraftOf } from './character-draft-of';
import type { ChoiceSaving } from './choice-saving';
import { marksChoices, type Offered, useOfferedChoices } from './use-changeable-choices';
import { useListsName } from './use-lists-name';

type ChoiceChangesProps = Pick<LoadedRules, 'pack' | 'pluginId' | 'api'> & {
  saving: ChoiceSaving;
  state: string | null | undefined;
  additions: readonly AddedEntry[];
  ruleOptions: RuleOptionSettings;
  isAllowed: boolean;
  hasGroups: boolean;
  enqueue: MutationQueue['enqueue'];
  children: ReactNode;
};

type Asked = ChoiceChangeRequest & { lists: readonly ChosenList[]; openedAt: number; origin: Element | null };

const choicesOf = (state: string | null | undefined) => (state ? (JSON.parse(state) as CharacterDraft).choices : {});

const none: readonly ChosenList[] = [];
const noStates: Offered['states'] = {};

function returnFocus({ origin, fallbackFocus }: Asked) {
  const isThere = origin instanceof HTMLElement && origin.isConnected && origin !== document.body;
  (isThere ? origin : fallbackFocus?.current)?.focus();
}

export function ChoiceChanges({
  pack,
  pluginId,
  api,
  saving,
  state,
  additions,
  ruleOptions,
  isAllowed,
  hasGroups,
  enqueue,
  children,
}: ChoiceChangesProps) {
  const { t } = useLingui();
  const showUndo = useUndoToast();
  const showError = useErrorToast();
  const nameOf = useListsName(pack);
  const isEnabled = isAllowed && marksChoices(api);
  const isLoaded = isEnabled || hasGroups;
  const character = useMemo(
    () => (isLoaded && state ? characterDraftOf(state, undefined, additions) : null),
    [additions, isLoaded, state],
  );
  const inputs = useStepInputsOf(pack, ruleOptions, null);
  const find = useFindEntry(pack);
  const { offered, failure } = useOfferedChoices({ pack, pluginId, character, inputs });
  const lists = useMemo(
    () =>
      character && offered && !failure ? chosenLists(offered.choices, character, pack.sheet?.rests ?? [], find) : null,
    [character, failure, find, offered, pack],
  );
  const changeable = useMemo(
    () => (isEnabled && lists ? lists.filter(({ changing }) => changing.length > 0) : none),
    [isEnabled, lists],
  );
  const [asked, setAsked] = useState<Asked | null>(null);
  const openings = useRef(0);
  const openedDialog = useRef<number | null>(null);
  const latestState = useRef(state);
  useEffect(() => {
    latestState.current = state;
  }, [state]);

  const change = useCallback(
    (edited: readonly ChosenList[], request: ChoiceChangeRequest = {}) => {
      openings.current += 1;
      openedDialog.current = openings.current;
      const { rest } = request;
      const all = withSharers(edited, changeable);
      const lists = rest
        ? all.map((list) => listAtRest(list, rest)).filter(({ changing }) => changing.length > 0)
        : all;
      setAsked({ ...request, lists, openedAt: openings.current, origin: document.activeElement });
    },
    [changeable],
  );
  const states = (lists && offered?.states) || noStates;
  const changes = useMemo(() => ({ lists, changeable, change, states }), [change, changeable, lists, states]);

  const commands = useMemo(
    (): AppCommand[] =>
      changeable.map((list) => {
        const name = nameOf([list]);
        return {
          id: `character.choice.${list.changing[0]!.key}`,
          title: list.isGap ? t`Choose ${name}` : t`Change ${name}`,
          section: AppCommandSection.Character,
          effect: AppCommandEffect.Change,
          icon: <Repeat aria-hidden />,
          parameters: noParameters,
          isAvailable: true,
          run: () => change([list]),
        };
      }),
    [change, changeable, nameOf, t],
  );
  useRegisterAppCommands(commands);

  const send = async (selections: readonly SelectionChange[]) => {
    let before: string | null | undefined;
    let after: string | null | undefined;
    await enqueue(async () => {
      before = latestState.current;
      after = (await saving.change(selections)) ?? before;
      latestState.current = after;
    });
    return { before: choicesOf(before), after: choicesOf(after) };
  };

  const closeDialog = (openedAt: number): boolean => {
    if (openedDialog.current !== openedAt) {
      return false;
    }
    openedDialog.current = null;
    setAsked(null);
    return true;
  };

  const save = async ({ lists: edited, openedAt, onSaved }: Asked, selections: readonly SelectionChange[]) => {
    const former = character?.choices ?? {};
    const saved = await send(selections);
    closeDialog(openedAt);
    onSaved?.();
    const name = nameOf(edited);
    // Why: the server allows no change after a gap is filled, so there is nothing to undo.
    const gaps = edited.filter(({ isGap }) => isGap).flatMap(({ changing }) => changing.map(({ key }) => key));
    if (selections.some(({ key }) => gaps.includes(key))) {
      toast({ title: t`${name} chosen`, tone: Tone.Success });
      return;
    }
    showUndo({
      title: t`${name} changed`,
      onUndo: () => void send(reversedChanges(former, selections, saved)).catch(showError),
    });
  };

  return (
    <ChoiceChangesProvider value={changes}>
      {children}
      {asked && character && (
        <ChangeChoiceDialog
          key={asked.openedAt}
          pack={pack}
          pluginId={pluginId}
          keptChoices={saving.keptChoices}
          character={character}
          ruleOptions={ruleOptions}
          lists={asked.lists}
          rest={asked.rest ?? null}
          openedAt={asked.openedAt}
          onSave={(selections) => save(asked, selections)}
          onUnchanged={() => {
            if (closeDialog(asked.openedAt)) {
              asked.onSaved?.();
            }
          }}
          onClose={() => closeDialog(asked.openedAt)}
          onReturnFocus={() => returnFocus(asked)}
        />
      )}
    </ChoiceChangesProvider>
  );
}
