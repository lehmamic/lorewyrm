import type {
  AdditionTerms,
  AdditionTermsRequest,
  CharacterDraft,
  ChoiceIssue,
  CraftingRecipes,
  CraftingRequest,
  DerivedStats,
  DifficultyRequest,
  DifficultyResult,
  Entry,
  EntryFilter,
  HazardAnswer,
  HazardRequest,
  HoldingAnswer,
  HoldingRequest,
  MigrateRequest,
  OptionDescriptionRequest,
  OptionDescriptions,
  PluginBundle,
  RollDescription,
  RollDescriptionRequest,
  RollRequest,
  RollResult,
  StatblockChoice,
  StatblockData,
  StatblockDescribeRequest,
  StatblockReadRequest,
  StatblockView,
  StepIssue,
  StepOptions,
  StepRequest,
} from '@lorewyrm/plugin-api';

export type {
  AdditionTerms,
  AdditionTermsRequest,
  CharacterDraft,
  ChoiceIssue,
  CraftingRecipes,
  CraftingRequest,
  DerivedStats,
  DifficultyRequest,
  DifficultyResult,
  Entry,
  HazardAnswer,
  HazardRequest,
  HoldingAnswer,
  HoldingRequest,
  MigrateRequest,
  OptionDescriptionRequest,
  OptionDescriptions,
  PluginBundle,
  RollDescription,
  RollDescriptionRequest,
  RollRequest,
  RollResult,
  StatblockChoice,
  StatblockData,
  StatblockDescribeRequest,
  StatblockReadRequest,
  StatblockView,
  StepIssue,
  StepOptions,
  StepRequest,
};

export type RuleEntrySource = {
  resolve: (ids: readonly string[]) => Promise<Record<string, Entry | null>>;
  // Without it only the entries of the plugin are offered.
  search?: (filter: EntryFilter) => Promise<{ entry: Entry }[]>;
};

export type PluginCallOptions = {
  locale?: string;
  entries?: RuleEntrySource;
  // Asks about a step that is not open yet: the plugin may refuse it, nobody has to see that.
  isAhead?: boolean;
};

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
  statblockChoices: (
    pluginId: string,
    request: StatblockReadRequest,
    options?: PluginCallOptions,
  ) => Promise<StatblockChoice[]>;
  describeStatblock: (
    pluginId: string,
    request: StatblockDescribeRequest,
    options?: PluginCallOptions,
  ) => Promise<StatblockView>;
  describeOptions: (
    pluginId: string,
    request: OptionDescriptionRequest,
    options?: PluginCallOptions,
  ) => Promise<OptionDescriptions>;
  crafting: (pluginId: string, request: CraftingRequest, options?: PluginCallOptions) => Promise<CraftingRecipes>;
  holding: (pluginId: string, request: HoldingRequest, options?: PluginCallOptions) => Promise<HoldingAnswer>;
  hazard: (pluginId: string, request: HazardRequest, options?: PluginCallOptions) => Promise<HazardAnswer>;
  additionTerms: (
    pluginId: string,
    request: AdditionTermsRequest,
    options?: PluginCallOptions,
  ) => Promise<AdditionTerms>;
  migrate: (pluginId: string, request: MigrateRequest, options?: PluginCallOptions) => Promise<CharacterDraft>;
  dispose: () => void;
};

export type CreatePluginHost = () => PluginHost;
