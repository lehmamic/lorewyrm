import { useLingui } from '@lingui/react/macro';
import { Repeat } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { type ChoiceChangeRequest, ChoiceChangesProvider } from '../character-sheet/choice-changes-context';
import { type ChosenList, chosenLists, listAtRest } from '../features/chosen-lists';
import { reversedChanges, type SelectionChange } from '../features/list-selection';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import type { MutationQueue } from '../relay/use-mutation-queue';
import type { LoadedRules } from '../rule-engine/rules-boundary';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { type RuleOptionSettings, useStepInputsOf } from '../workflows/step-inputs';
import { ChangeChoiceDialog } from './change-choice-dialog';
import { type AddedEntry, characterDraftOf } from './character-draft-of';
import { useChangeCharacterChoicesMutation } from './use-change-character-choices-mutation';
import { marksChoices, useOfferedChoices } from './use-changeable-choices';
import { useListsName } from './use-lists-name';

type ChoiceChangesProps = Pick<LoadedRules, 'pack' | 'pluginId' | 'api'> & {
  characterId: string;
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

function returnFocus({ origin, fallbackFocus }: Asked) {
  const isThere = origin instanceof HTMLElement && origin.isConnected && origin !== document.body;
  (isThere ? origin : fallbackFocus?.current)?.focus();
}

export function ChoiceChanges({
  pack,
  pluginId,
  api,
  characterId,
  state,
  additions,
  ruleOptions,
  isAllowed,
  hasGroups,
  enqueue,
  children,
}: ChoiceChangesProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { execute } = useChangeCharacterChoicesMutation();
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

  const change = useCallback((edited: readonly ChosenList[], request: ChoiceChangeRequest = {}) => {
    openings.current += 1;
    openedDialog.current = openings.current;
    const { rest } = request;
    const lists = rest ? edited.map((list) => listAtRest(list, rest)) : edited;
    setAsked({ ...request, lists, openedAt: openings.current, origin: document.activeElement });
  }, []);
  const changes = useMemo(() => ({ lists, changeable, change }), [change, changeable, lists]);

  const commands = useMemo(
    (): AppCommand[] =>
      changeable.map((list) => {
        const name = nameOf([list]);
        return {
          id: `character.choice.${list.changing[0]!.key}`,
          title: t`Change ${name}`,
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
      const { changeCharacterChoices } = await execute({
        input: {
          id: characterId,
          changes: selections.map(({ key, selection }) => ({
            key,
            selection: selection && JSON.stringify(selection),
          })),
          locale,
        },
        locale,
      });
      after = changeCharacterChoices.character?.state ?? before;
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
          characterId={characterId}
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
