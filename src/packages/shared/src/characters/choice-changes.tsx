import { useLingui } from '@lingui/react/macro';
import { Repeat } from 'lucide-react';
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';

import type { ChoiceSelection } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import {
  type ChangeableChoice,
  type ChoiceChangeRequest,
  ChoiceChangesProvider,
} from '../character-sheet/choice-changes-context';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import type { MutationQueue } from '../relay/use-mutation-queue';
import type { LoadedRules } from '../rule-engine/rules-boundary';
import { useLocalize } from '../rule-engine/use-localize';
import { type RuleOptionSettings, useStepInputsOf } from '../workflows/step-inputs';
import { ChangeChoiceDialog } from './change-choice-dialog';
import { type AddedEntry, characterDraftOf } from './character-draft-of';
import { useChangeCharacterChoiceMutation } from './use-change-character-choice-mutation';
import { marksChoices, useChangeableChoices } from './use-changeable-choices';

type ChoiceChangesProps = Pick<LoadedRules, 'pack' | 'pluginId' | 'api'> & {
  characterId: string;
  state: string | null | undefined;
  additions: readonly AddedEntry[];
  ruleOptions: RuleOptionSettings;
  isAllowed: boolean;
  enqueue: MutationQueue['enqueue'];
  children: ReactNode;
};

type Asked = ChoiceChangeRequest & { choice: ChangeableChoice; openedAt: number; origin: Element | null };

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
  enqueue,
  children,
}: ChoiceChangesProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const localize = useLocalize();
  const { execute } = useChangeCharacterChoiceMutation();
  const showUndo = useUndoToast();
  const showError = useErrorToast();
  const isEnabled = isAllowed && marksChoices(api);
  const character = useMemo(
    () => (isEnabled && state ? characterDraftOf(state, undefined, additions) : null),
    [additions, isEnabled, state],
  );
  const inputs = useStepInputsOf(pack, ruleOptions, null);
  const choices = useChangeableChoices({ pack, pluginId, character, inputs });
  const [asked, setAsked] = useState<Asked | null>(null);
  const openings = useRef(0);

  const change = useCallback((choice: ChangeableChoice, request: ChoiceChangeRequest = {}) => {
    openings.current += 1;
    setAsked({ ...request, choice, openedAt: openings.current, origin: document.activeElement });
  }, []);
  const changes = useMemo(() => ({ choices, change }), [change, choices]);
  const nameOf = useCallback(({ choice }: ChangeableChoice) => localize(choice.label ?? { en: choice.id }), [localize]);

  const commands = useMemo(
    (): AppCommand[] =>
      choices.map((choice) => {
        const name = nameOf(choice);
        return {
          id: `character.choice.${choice.key}`,
          title: t`Change ${name}`,
          section: AppCommandSection.Character,
          effect: AppCommandEffect.Change,
          icon: <Repeat aria-hidden />,
          parameters: noParameters,
          isAvailable: true,
          run: () => change(choice),
        };
      }),
    [change, choices, nameOf, t],
  );
  useRegisterAppCommands(commands);

  const send = (key: string, selection: ChoiceSelection) =>
    enqueue(() => execute({ input: { id: characterId, key, selection: JSON.stringify(selection), locale }, locale }));

  const save = async ({ choice, openedAt, onSaved }: Asked, selection: ChoiceSelection) => {
    const former = character?.choices[choice.key] ?? {};
    await send(choice.key, selection);
    setAsked((current) => (current?.openedAt === openedAt ? null : current));
    onSaved?.();
    const name = nameOf(choice);
    showUndo({ title: t`${name} changed`, onUndo: () => void send(choice.key, former).catch(showError) });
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
          choice={asked.choice}
          isAfterRest={asked.isAfterRest ?? false}
          openedAt={asked.openedAt}
          onSave={(selection) => save(asked, selection)}
          onUnchanged={() => {
            asked.onSaved?.();
            setAsked(null);
          }}
          onClose={() => setAsked(null)}
          onReturnFocus={() => returnFocus(asked)}
        />
      )}
    </ChoiceChangesProvider>
  );
}
