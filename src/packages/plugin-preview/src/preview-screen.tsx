import { useLingui } from '@lingui/react/macro';
import { UserRound } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
  AppShell,
  AppShellMain,
  ContentArea,
  EmptyState,
  Heading,
  Spinner,
  VisuallyHidden,
} from '@lorewyrm/design-system';
import { isLocale, useLocale, useUrlState } from '@lorewyrm/shared/character-sheet';
import type { CreatePluginHost } from '@lorewyrm/shared/rule-engine';

import { sendProblem, useCommandConnection } from './command-connection';
import { PlayedSheet, type SheetState } from './played-sheet';
import { createPluginActivity } from './plugin-activity';
import { PreviewFrame, RailSpace, SheetPlace, Waiting } from './preview.styled';
import { pictureValue, previewSchema } from './preview-address';
import { PreviewBar } from './preview-bar';
import { PreviewMessages } from './preview-messages';
import type { LoadedPackage, PreviewCharacter } from './protocol';
import { useCharacterDraft } from './use-character-draft';
import { usePreviewReport } from './use-preview-report';

function useShownCharacter(loaded: LoadedPackage | null, requested: string | null, isPicture: boolean) {
  const [pinned, setPinned] = useState<string | null>(null);
  const characters = loaded?.characters ?? [];
  const find = (id: string | null) => characters.find((character) => character.id === id);
  const fallback: PreviewCharacter | null = find(pinned) ?? characters[0] ?? null;

  // Why: a new build must not switch to another character because the examples changed their order.
  if (fallback && fallback.id !== pinned) {
    setPinned(fallback.id);
  }
  const found = find(requested);
  const isUnknown = isPicture && requested !== null && loaded !== null && !found;

  return { characters, character: isUnknown ? null : (found ?? fallback), isUnknown };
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
  const createHost = useCallback(
    (revision: number) => activity.observe(createPluginHost(), revision),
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
  const viewOf = (build: LoadedPackage | null) => `${build?.revision} ${character?.id} ${locale} ${resets}`;
  const view = viewOf(loaded);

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

  usePreviewReport({
    view: `${view} ${address.tab} ${address.actions} ${address.entries}`,
    failure,
    tabs: isShown ? sheetState.tabs : null,
  });

  const reset = () => {
    holdHeight();
    setResets((count) => count + 1);
  };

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
    if (!shownDraft) {
      return problems.length > 0 ? null : (
        <Waiting>
          <Spinner label={t`Migrating the character`} />
        </Waiting>
      );
    }
    return (
      <PlayedSheet
        key={`${character.id} ${resets}`}
        createHost={createHost}
        reportFailure={activity.reportFailure}
        loaded={shownDraft.loaded}
        character={shownDraft.draft}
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
              onCharacterChange={(next) => change({ character: next })}
              locale={locale}
              onLocaleChange={(language) => change({ language })}
              onReset={reset}
            />
          )
        }
        toolRail={<RailSpace data-tool-rail="" />}
      >
        <AppShellMain>
          <ContentArea>
            <VisuallyHidden>
              <Heading level={1}>{t`Character sheet preview`}</Heading>
            </VisuallyHidden>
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
