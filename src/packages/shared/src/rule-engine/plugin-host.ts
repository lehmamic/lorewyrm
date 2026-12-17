import type {
  CharacterDraft,
  ChoiceIssue,
  DerivedStats,
  Entry,
  PluginBundle,
  RollRequest,
  RollResult,
} from '@dm-tool/system-api';

export type { CharacterDraft, ChoiceIssue, DerivedStats, Entry, PluginBundle, RollRequest, RollResult };

export type PluginCallOptions = { locale?: string };

export type PluginHost = {
  load: (bundle: PluginBundle) => Promise<void>;
  deriveStats: (pluginId: string, character: CharacterDraft, options?: PluginCallOptions) => Promise<DerivedStats>;
  resolveRoll: (
    pluginId: string,
    request: RollRequest,
    seed: number,
    options?: PluginCallOptions,
  ) => Promise<RollResult>;
  validateChoices: (pluginId: string, draft: CharacterDraft, options?: PluginCallOptions) => Promise<ChoiceIssue[]>;
  dispose: () => void;
};

export type EntryResolver = (pluginId: string, entryId: string) => Promise<Entry | null>;

export type PluginHostContext = { resolveEntry?: EntryResolver };

export type CreatePluginHost = (context: PluginHostContext) => PluginHost;
