import { useLingui } from '@lingui/react/macro';
import { type Ref, useEffect, useImperativeHandle, useMemo, useState } from 'react';

import { Spinner } from '@lorewyrm/design-system';
import { type CharacterDraft, pluginKey } from '@lorewyrm/plugin-api';
import {
  CharacterSheet,
  createLocalRuleEntries,
  LoadStatus,
  PluginHostProvider,
  RuleEntriesContext,
  SheetPlayProvider,
  useLocale,
  useLocalSheetPlay,
  usePluginHost,
  useShownSheet,
} from '@lorewyrm/shared/character-sheet';
import type { PluginHost } from '@lorewyrm/shared/rule-engine';

import { Waiting } from './preview.styled';
import type { LoadedPackage } from './protocol';

export type SheetState =
  | { kind: 'calculating'; view: string }
  | { kind: 'shown'; view: string; tabs: string[] }
  | { kind: 'failed'; view: string; message: string };

export type SheetAddress = {
  activeTab: string | null;
  onTabChange: (tab: string | null) => void;
  actionFilter: string | null;
  onActionFilterChange: (filter: string | null) => void;
};

export type PlayedSheetHandle = { reset: () => void };

type LoadedSheetProps = SheetAddress & {
  loaded: LoadedPackage;
  character: CharacterDraft;
  view: string;
  onState: (state: SheetState) => void;
};

type ReportedSheetProps = Omit<LoadedSheetProps, 'loaded'> & {
  pack: LoadedPackage['bundle']['pack'];
  pluginId: string;
};

function ReportedSheet({ pack, pluginId, character, view, onState, ...address }: ReportedSheetProps) {
  const shown = useShownSheet({ pack, pluginId, character });
  const tabs = shown && JSON.stringify(shown.tabs.map(({ id }) => id));
  const entries = shown?.entries;
  const hasFailed = shown?.hasFailed;

  useEffect(() => {
    if (!pack.sheet) {
      onState({ kind: 'failed', view, message: 'This rule system has no character sheet.' });
    } else if (hasFailed || entries === LoadStatus.Failed) {
      onState({ kind: 'failed', view, message: 'The rule system could not calculate this character.' });
    } else if (tabs !== null && entries === LoadStatus.Ready) {
      onState({ kind: 'shown', view, tabs: JSON.parse(tabs) as string[] });
    } else {
      onState({ kind: 'calculating', view });
    }
  }, [entries, hasFailed, onState, pack.sheet, tabs, view]);

  return <CharacterSheet pack={pack} pluginId={pluginId} character={character} {...address} />;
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
      <ReportedSheet pack={bundle.pack} pluginId={pluginKey(bundle.manifest)} {...sheet} />
    </RuleEntriesContext>
  );
}

const nothingPlayed = {};

type PlayedSheetProps = LoadedSheetProps & {
  createHost: (revision: number) => PluginHost;
  ref: Ref<PlayedSheetHandle>;
};

export function PlayedSheet({ createHost, ref, loaded, character, ...sheet }: PlayedSheetProps) {
  const { values, play, reset } = useLocalSheetPlay({ initial: character.play ?? nothingPlayed });
  const played = useMemo(() => ({ ...character, play: values }), [character, values]);

  useImperativeHandle(ref, () => ({ reset }), [reset]);

  return (
    <SheetPlayProvider value={play}>
      <PluginHostProvider key={loaded.revision} createPluginHost={() => createHost(loaded.revision)}>
        <LoadedSheet loaded={loaded} character={played} {...sheet} />
      </PluginHostProvider>
    </SheetPlayProvider>
  );
}
