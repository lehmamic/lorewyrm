import type {
  CharacterDraft,
  ChoiceIssue,
  DerivedStats,
  DifficultyRequest,
  DifficultyResult,
  Entry,
  PluginBundle,
  RollDescription,
  RollDescriptionRequest,
  RollRequest,
  RollResult,
  StatblockData,
  StatblockDescribeRequest,
  StatblockReadRequest,
  StatblockView,
  StepIssue,
  StepOptions,
  StepRequest,
} from '@dm-tool/system-api';

export type {
  CharacterDraft,
  ChoiceIssue,
  DerivedStats,
  DifficultyRequest,
  DifficultyResult,
  Entry,
  PluginBundle,
  RollDescription,
  RollDescriptionRequest,
  RollRequest,
  RollResult,
  StatblockData,
  StatblockDescribeRequest,
  StatblockReadRequest,
  StatblockView,
  StepIssue,
  StepOptions,
  StepRequest,
};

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
  describeRolls: (
    pluginId: string,
    request: RollDescriptionRequest,
    options?: PluginCallOptions,
  ) => Promise<RollDescription[]>;
  difficulty: (pluginId: string, request: DifficultyRequest, options?: PluginCallOptions) => Promise<DifficultyResult>;
  options: (pluginId: string, request: StepRequest, options?: PluginCallOptions) => Promise<StepOptions>;
  validateStep: (pluginId: string, request: StepRequest, options?: PluginCallOptions) => Promise<StepIssue[]>;
  readStatblock: (
    pluginId: string,
    request: StatblockReadRequest,
    options?: PluginCallOptions,
  ) => Promise<StatblockData>;
  describeStatblock: (
    pluginId: string,
    request: StatblockDescribeRequest,
    options?: PluginCallOptions,
  ) => Promise<StatblockView>;
  dispose: () => void;
};

export type EntryResolver = (pluginId: string, entryId: string) => Promise<Entry | null>;

export type PluginHostContext = { resolveEntry?: EntryResolver };

export type CreatePluginHost = (context: PluginHostContext) => PluginHost;
