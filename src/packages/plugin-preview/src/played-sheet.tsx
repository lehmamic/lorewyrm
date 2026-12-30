import { useLingui } from '@lingui/react/macro';
import { Component, createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { Spinner } from '@lorewyrm/design-system';
import { type CharacterDraft, type CharacterPlay, pluginKey, type Workflow } from '@lorewyrm/plugin-api';
import {
  CharacterSheet,
  createLocalRuleEntries,
  LoadStatus,
  PluginHostProvider,
  RuleEntriesContext,
  type SheetPlay,
  SheetPlayProvider,
  useLocale,
  useLocalSheetPlay,
  usePluginHost,
  useShownSheet,
} from '@lorewyrm/shared/character-sheet';
import { type PluginHost, withPackValues } from '@lorewyrm/shared/rule-engine';
import {
  AdditionsProvider,
  type Dice,
  DiceProvider,
  FlowButtons,
  flowsOf,
  hasReachedNext,
} from '@lorewyrm/shared/workflows';

import { type PlayedCharacter, started } from './played-character';
import { type ChangePlayed, PlayedWorkflow } from './played-workflow';
import type { PluginActivity } from './plugin-activity';
import { Waiting } from './preview.styled';
import { PreviewChoices } from './preview-choices';
import { PreviewHead } from './preview-head';
import type { LoadedPackage } from './protocol';
import type { SheetState } from './sheet-state';

// Only the sheet plays, a workflow shows it read-only as in the app.
const PlayContext = createContext<SheetPlay | null>(null);

const additionsOf = ({ additions = [] }: CharacterDraft) =>
  additions.map(({ id, as }) => ({ entryId: id, role: as, note: null, isFromGameMaster: false }));

export type SheetAddress = {
  activeTab: string | null;
  onTabChange: (tab: string | null) => void;
  actionFilter: string | null;
  onActionFilterChange: (filter: string | null) => void;
  entryFilter: string | null;
  onEntryFilterChange: (filter: string | null) => void;
};

type LoadedSheetProps = SheetAddress & {
  loaded: LoadedPackage;
  played: PlayedCharacter;
  // What was played on the sheet since it was shown.
  values: CharacterPlay;
  onChange: ChangePlayed;
  requestedStep: string | null;
  view: string;
  onState: (state: SheetState) => void;
};

type ReportedSheetProps = SheetAddress & {
  pack: LoadedPackage['bundle']['pack'];
  pluginId: string;
  character: CharacterDraft;
  name: string | null;
  onStart: (workflow: Workflow) => void;
  api: string;
  finished: CharacterDraft;
  onChangeChoices: (character: CharacterDraft) => void;
  view: string;
  onState: (state: SheetState) => void;
};

function ReportedSheet(props: ReportedSheetProps) {
  const { pack, pluginId, api, character, finished, name, onStart, onChangeChoices, view, onState, ...address } = props;
  const shown = useShownSheet({ pack, pluginId, character });
  const [shownTabs, setShownTabs] = useState<string[] | null>(null);
  const tabs = shown && shownTabs && JSON.stringify(shownTabs);
  const entries = shown?.entries;
  const hasFailed = shown?.hasFailed;

  useEffect(() => {
    if (!pack.sheet) {
      onState({ kind: 'failed', view, message: 'This rule system has no character sheet.' });
    } else if (hasFailed || entries === LoadStatus.Failed) {
      onState({ kind: 'failed', view, message: 'The rule system could not calculate this character.' });
    } else if (tabs !== null && entries === LoadStatus.Ready) {
      onState({ kind: 'shown', view, tabs: JSON.parse(tabs) as string[], workflow: null });
    } else {
      onState({ kind: 'calculating', view });
    }
  }, [entries, hasFailed, onState, pack.sheet, tabs, view]);

  const flows = (
    <FlowButtons
      flows={flowsOf(pack, character)}
      isReady={shown !== null && hasReachedNext(pack, character, shown.stats)}
      onStart={onStart}
    />
  );

  return (
    <PreviewChoices
      pack={pack}
      pluginId={pluginId}
      api={api}
      character={finished}
      hasGroups={Boolean(shown?.stats.groups?.length)}
      onChange={onChangeChoices}
    >
      <PreviewHead name={name} flows={flows}>
        <CharacterSheet pack={pack} pluginId={pluginId} character={character} onTabsShown={setShownTabs} {...address} />
      </PreviewHead>
    </PreviewChoices>
  );
}

type ShownCharacterProps = Omit<LoadedSheetProps, 'loaded'> & {
  pack: LoadedPackage['bundle']['pack'];
  pluginId: string;
  api: string;
};

function ShownCharacter({
  pack,
  pluginId,
  api,
  played,
  values,
  onChange,
  requestedStep,
  view,
  onState,
  ...address
}: ShownCharacterProps) {
  const play = useContext(PlayContext);
  const { finished, name, open } = played;
  const character = useMemo(() => finished && { ...finished, play: values }, [finished, values]);
  const changeChoices = useCallback(
    (changed: CharacterDraft) =>
      onChange((current) => ({ ...current, finished: { ...changed, play: current.finished?.play } })),
    [onChange],
  );

  if (open) {
    return (
      <AdditionsProvider value={additionsOf(open.character)}>
        <PlayedWorkflow
          pack={pack}
          pluginId={pluginId}
          played={{ ...played, open }}
          onChange={onChange}
          requestedStep={requestedStep}
          view={view}
          onState={onState}
        />
      </AdditionsProvider>
    );
  }
  return (
    <SheetPlayProvider value={play}>
      <AdditionsProvider value={additionsOf(character!)}>
        <ReportedSheet
          pack={pack}
          pluginId={pluginId}
          api={api}
          character={character!}
          finished={finished!}
          name={name}
          onStart={(workflow) => onChange(() => started(character!, name, workflow))}
          onChangeChoices={changeChoices}
          view={view}
          onState={onState}
          {...address}
        />
      </AdditionsProvider>
    </SheetPlayProvider>
  );
}

function LoadedSheet({ loaded, ...sheet }: LoadedSheetProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const host = usePluginHost();
  const { bundle, compendium } = loaded;
  const [status, setStatus] = useState<LoadStatus>(LoadStatus.Loading);
  const entries = useMemo(
    () => createLocalRuleEntries({ pack: bundle.pack, compendium, locale }),
    [bundle.pack, compendium, locale],
  );
  // Why: the first pack that names a value wins, as on the server.
  const pack = useMemo(
    () => withPackValues(bundle.pack, Object.assign({}, ...compendium.map((part) => part.values).reverse())),
    [bundle.pack, compendium],
  );

  useEffect(() => {
    let isActive = true;
    host.load(bundle).then(
      () => isActive && setStatus(LoadStatus.Ready),
      () => isActive && setStatus(LoadStatus.Failed),
    );
    return () => {
      isActive = false;
    };
  }, [bundle, host]);

  if (status === LoadStatus.Failed) {
    return null;
  }
  if (status === LoadStatus.Loading) {
    return (
      <Waiting>
        <Spinner label={t`Loading the plugin`} />
      </Waiting>
    );
  }
  return (
    <RuleEntriesContext value={entries}>
      <ShownCharacter pack={pack} pluginId={pluginKey(bundle.manifest)} api={bundle.manifest.api} {...sheet} />
    </RuleEntriesContext>
  );
}

type SheetBoundaryProps = { onError: (error: unknown) => void; children: ReactNode };

class SheetBoundary extends Component<SheetBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

type ReportFailure = PluginActivity['reportFailure'];

function GuardedSheet({ reportFailure, ...sheet }: LoadedSheetProps & { reportFailure: ReportFailure }) {
  const host = usePluginHost();

  return (
    <SheetBoundary
      onError={(error) => reportFailure(host, 'sheet', error instanceof Error ? error.message : String(error))}
    >
      <LoadedSheet {...sheet} />
    </SheetBoundary>
  );
}

const nothingPlayed = {};

type PlayedSheetProps = Omit<LoadedSheetProps, 'values'> & {
  createHost: (revision: number) => PluginHost;
  reportFailure: ReportFailure;
  dice: Dice;
  onPlayed: (values: CharacterPlay) => void;
};

export function PlayedSheet({ createHost, loaded, played, dice, onPlayed, ...sheet }: PlayedSheetProps) {
  const { values, play } = useLocalSheetPlay({ initial: played.finished?.play ?? nothingPlayed });
  useEffect(() => onPlayed(values), [onPlayed, values]);

  return (
    <PlayContext value={play}>
      <DiceProvider value={dice}>
        <PluginHostProvider key={loaded.revision} createPluginHost={() => createHost(loaded.revision)}>
          <GuardedSheet loaded={loaded} played={played} values={values} {...sheet} />
        </PluginHostProvider>
      </DiceProvider>
    </PlayContext>
  );
}
