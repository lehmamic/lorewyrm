import { useLingui } from '@lingui/react/macro';
import { TriangleAlert, UserRound } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import {
  Alert,
  AppShell,
  AppShellMain,
  ContentArea,
  EmptyState,
  Heading,
  Spinner,
  Tone,
  VisuallyHidden,
} from '@lorewyrm/design-system';
import type { CharacterPlay } from '@lorewyrm/plugin-api';
import { isLocale, UrlHistory, useLocale, useUrlState } from '@lorewyrm/shared/character-sheet';
import type { CreatePluginHost } from '@lorewyrm/shared/rule-engine';
import { newCharacter } from '@lorewyrm/shared/workflows';

import { sendProblem, useCommandConnection } from './command-connection';
import { closed, outputOf, started } from './played-character';
import { PlayedSheet } from './played-sheet';
import { createPluginActivity } from './plugin-activity';
import { PreviewFrame, RailSpace, SheetPlace, Waiting } from './preview.styled';
import { newCharacterId, pictureValue, previewSchema } from './preview-address';
import { PreviewBar } from './preview-bar';
import { createPreviewDice } from './preview-dice';
import { PreviewMessages } from './preview-messages';
import type { LoadedPackage, PreviewCharacter, PreviewView } from './protocol';
import { saveFile } from './save-file';
import type { SheetState } from './sheet-state';
import { useCharacterDraft } from './use-character-draft';
import { heldOf, usePlayedCharacter } from './use-played-character';
import { usePreviewActions } from './use-preview-actions';
import { usePreviewReport } from './use-preview-report';

function useEmptyCharacter(loaded: LoadedPackage | null): PreviewCharacter | null {
  const { t } = useLingui();
  const label = t`New character`;

  return useMemo(() => {
    if (!loaded) {
      return null;
    }
    const { pack, manifest } = loaded.bundle;
    return { id: newCharacterId, label, draft: newCharacter(pack, manifest.id), fromVersion: null };
  }, [label, loaded]);
}

function useShownCharacter(loaded: LoadedPackage | null, requested: string | null, isPicture: boolean) {
  const empty = useEmptyCharacter(loaded);
  const [pinned, setPinned] = useState<string | null>(null);
  const characters = loaded?.characters ?? [];
  const find = (id: string | null) => characters.find((character) => character.id === id);
  const fallback: PreviewCharacter | null = find(pinned) ?? characters[0] ?? null;

  // Why: a new build must not switch to another character because the examples changed their order.
  if (fallback && fallback.id !== pinned) {
    setPinned(fallback.id);
  }
  const found = requested === newCharacterId ? (empty ?? undefined) : find(requested);
  const isUnknown = isPicture && requested !== null && loaded !== null && !found;

  const character = isUnknown ? null : (found ?? fallback);
  const offered = character && character === empty ? [...characters, empty] : characters;

  return { characters: offered, character, isUnknown };
}

export function PreviewScreen({ createPluginHost }: { createPluginHost: CreatePluginHost }) {
  const { t, i18n } = useLingui();
  const { locale, setLocale } = useLocale();
  const [address, change] = useUrlState(previewSchema);
  const place = useRef<HTMLDivElement>(null);
  // Why: a new build or a reset starts the sheet again, and a shorter page for a moment would lose the scroll position.
  const holdHeight = useCallback(() => {
    if (place.current) {
      place.current.style.minHeight = `${place.current.offsetHeight}px`;
    }
  }, []);
  const { state, isConnected } = useCommandConnection(holdHeight);
  const [activity] = useState(() => createPluginActivity(sendProblem));
  const { openCalls, problems: allProblems } = useSyncExternalStore(activity.subscribe, activity.snapshot);
  const isDraft = useRef(false);
  const createHost = useCallback(
    (revision: number) => activity.observe(createPluginHost(), revision, () => isDraft.current),
    [activity, createPluginHost],
  );
  const [sheetState, setSheetState] = useState<SheetState | null>(null);
  const [resets, setResets] = useState(0);

  const isPicture = address.picture === pictureValue;
  const requestedLocale = isLocale(address.language) ? address.language : null;
  useEffect(() => {
    if (requestedLocale && requestedLocale !== locale) {
      setLocale(requestedLocale);
    }
  }, [locale, requestedLocale, setLocale]);

  const loaded = state?.loaded ?? null;
  const { characters, character, isUnknown } = useShownCharacter(loaded, address.character, isPicture);
  const shownDraft = useCharacterDraft({ loaded, character, locale, createHost });
  const problems = allProblems.filter(({ revision }) => revision === loaded?.revision);
  const source = useMemo(
    () => (character && shownDraft ? { ...character, draft: shownDraft.draft } : null),
    [character, shownDraft],
  );
  const key = `${character?.id} ${resets}`;
  const requested = { workflow: address.workflow, step: address.step };
  const {
    played,
    change: changePlayed,
    begin,
    requestedStep,
    failure: beginningFailure,
  } = usePlayedCharacter({ key, loaded: shownDraft?.loaded ?? null, source, requested });
  const openWorkflow = played?.open?.workflow ?? null;
  const openStep = played?.open?.step || null;
  useLayoutEffect(() => {
    isDraft.current = openWorkflow !== null;
  }, [openWorkflow]);
  const playedValues = useRef<CharacterPlay>({});
  const keepValues = useCallback((values: CharacterPlay) => void (playedValues.current = values), []);
  const [diceFailure, setDiceFailure] = useState<{ key: string; message: string } | null>(null);
  const latestKey = useRef(key);
  useLayoutEffect(() => {
    latestKey.current = key;
  }, [key]);
  const [dice] = useState(() => createPreviewDice((message) => setDiceFailure({ key: latestKey.current, message })));
  const impossibleDice = diceFailure?.key === key ? diceFailure.message : null;
  const viewOf = (build: LoadedPackage | null) =>
    `${build?.revision} ${character?.id} ${locale} ${resets} ${openWorkflow}`;
  const view = viewOf(loaded);

  // Why: the address names what is shown, so that it can be opened again.
  useEffect(() => {
    if (played && (address.workflow !== openWorkflow || address.step !== openStep)) {
      change({ workflow: openWorkflow, step: openStep }, { history: UrlHistory.Replace });
    }
  }, [address.step, address.workflow, change, openStep, openWorkflow, played]);

  const failure = (() => {
    const [problem] = problems;
    if (problem) {
      return `The plugin failed in ${problem.operation}: ${problem.detail}`;
    }
    if (!state) {
      return isConnected ? null : 'The preview cannot reach the command.';
    }
    if (!loaded) {
      return state.build.kind === 'failed' ? state.build.message : null;
    }
    if (isUnknown) {
      return `There is no character ${address.character}.`;
    }
    if (!character) {
      return 'There is no character to show. Pass --character <file>.';
    }
    const ownFailure = beginningFailure ?? impossibleDice;
    if (ownFailure) {
      return ownFailure;
    }
    return sheetState?.kind === 'failed' && sheetState.view === view ? sheetState.message : null;
  })();
  const isShown =
    sheetState?.kind === 'shown' &&
    sheetState.view === view &&
    openCalls === 0 &&
    i18n.locale === (requestedLocale ?? locale);

  const isSettled = isShown || failure !== null;
  useEffect(() => {
    if (isSettled && place.current) {
      place.current.style.minHeight = '';
    }
  }, [isSettled, view]);

  const [shows, setShows] = useState(0);
  usePreviewReport({
    view: `${view} ${shows} ${isPicture} ${address.tab} ${address.actions} ${address.entries}`,
    failure,
    shown: isShown ? { tabs: sheetState.tabs, workflow: sheetState.workflow } : null,
    controls: { next: t`Next`, back: t`Back`, finish: t`Finish`, choose: t`Choose`, cancel: t`Cancel` },
  });

  usePreviewActions({
    show: ({ language, picture }: PreviewView) => {
      setShows((count) => count + 1);
      change({
        ...(language && { language }),
        ...(picture !== undefined && { picture: picture ? pictureValue : null }),
      });
    },
    queueDice: dice.queue,
    output: () => {
      if (!played) {
        throw new Error('There is no character to write.');
      }
      return outputOf(played, playedValues.current);
    },
  });

  const reset = () => {
    holdHeight();
    setResets(resets + 1);
    if (source && shownDraft) {
      begin(heldOf(`${source.id} ${resets + 1}`, shownDraft.loaded, source, { workflow: null, step: null }));
    }
  };

  const creation = loaded?.bundle.pack.workflows?.find(({ kind }) => kind === 'create');
  const newOne = () => {
    if (!loaded || !creation) {
      return;
    }
    if (character?.id !== newCharacterId) {
      change({ character: newCharacterId, workflow: creation.id, step: null });
      return;
    }
    const { pack, manifest } = loaded.bundle;
    setResets(resets + 1);
    begin({
      key: `${newCharacterId} ${resets + 1}`,
      revision: loaded.revision,
      changed: started(newCharacter(pack, manifest.id), null, creation),
      requestedStep: null,
      failure: null,
    });
  };

  const open = (id: string) => change({ character: id, workflow: null, step: null });
  const before = played && source && closed(played, source);
  const other = characters.find(({ id, open: draft }) => id !== newCharacterId && id !== character?.id && !draft);
  const close = before ? () => changePlayed(() => before) : other && (() => open(other.id));
  const save = () =>
    played &&
    character &&
    saveFile(`${character.id}.json`, `${JSON.stringify(outputOf(played, playedValues.current), null, 2)}\n`);

  const shownWorkflow = loaded?.bundle.pack.workflows?.find(({ id }) => id === openWorkflow);
  const workflowName = shownWorkflow && (shownWorkflow.label[locale] ?? shownWorkflow.label.en);
  // A creation is titled by the name of the character, in the head of the runner.
  const isCreation = shownWorkflow?.kind === 'create' && Boolean(played);

  const content = () => {
    if (!loaded) {
      if (state?.build.kind === 'failed' || !isConnected) {
        return null;
      }
      return (
        <Waiting>
          <Spinner label={t`Building the plugin`} />
        </Waiting>
      );
    }
    if (isUnknown) {
      const requested = address.character;
      return <EmptyState icon={<UserRound />} title={t`There is no character ${requested}`} />;
    }
    if (!character) {
      return (
        <EmptyState
          icon={<UserRound />}
          title={t`This plugin has no example character`}
          description={t`Start the preview with --character <file> to show one.`}
        />
      );
    }
    if (beginningFailure) {
      return <EmptyState icon={<TriangleAlert />} title={t`This cannot be shown`} description={beginningFailure} />;
    }
    if (!shownDraft || !played) {
      return problems.length > 0 ? null : (
        <Waiting>
          <Spinner label={t`Migrating the character`} />
        </Waiting>
      );
    }
    return (
      <PlayedSheet
        key={key}
        createHost={createHost}
        reportFailure={activity.reportFailure}
        loaded={shownDraft.loaded}
        played={played}
        onChange={changePlayed}
        requestedStep={requestedStep}
        dice={dice.roll}
        onPlayed={keepValues}
        view={viewOf(shownDraft.loaded)}
        onState={setSheetState}
        activeTab={address.tab}
        onTabChange={(tab) => change({ tab })}
        actionFilter={address.actions}
        onActionFilterChange={(actions) => change({ actions })}
        entryFilter={address.entries}
        onEntryFilterChange={(entries) => change({ entries })}
      />
    );
  };

  return (
    <PreviewFrame $isPicture={isPicture}>
      <AppShell
        header={
          isPicture ? null : (
            <PreviewBar
              characters={characters}
              character={character}
              onCharacterChange={open}
              locale={locale}
              onLocaleChange={(language) => change({ language })}
              onReset={reset}
              onNewCharacter={creation && newOne}
              onCloseWorkflow={openWorkflow ? close : undefined}
              onSaveFile={played ? save : undefined}
            />
          )
        }
        toolRail={<RailSpace data-tool-rail="" />}
      >
        <AppShellMain>
          <ContentArea>
            {isCreation ? null : workflowName ? (
              <Heading level={1}>{workflowName}</Heading>
            ) : (
              <VisuallyHidden>
                <Heading level={1}>{t`Character sheet preview`}</Heading>
              </VisuallyHidden>
            )}
            {impossibleDice && (
              <Alert tone={Tone.Danger} title={t`The queued dice do not fit`} description={impossibleDice} />
            )}
            <PreviewMessages
              build={state?.build ?? null}
              hasSheet={loaded !== null}
              isConnected={isConnected}
              problems={problems}
            />
            <SheetPlace ref={place}>{content()}</SheetPlace>
          </ContentArea>
        </AppShellMain>
      </AppShell>
    </PreviewFrame>
  );
}
