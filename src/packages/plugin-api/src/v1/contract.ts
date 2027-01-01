import type {
  AdditionTerms,
  AdditionTermsRequest,
  AdvanceRequest,
  CharacterDraft,
  ChoiceIssue,
  CraftingRecipes,
  CraftingRequest,
  DerivedStats,
  DifficultyRequest,
  DifficultyResult,
  HazardAnswer,
  HazardRequest,
  HoldingAnswer,
  HoldingRequest,
  LocalizedText,
  OptionDescriptionRequest,
  OptionDescriptions,
  PluginManifest,
  PluginPack,
  RollDescription,
  RollDescriptionRequest,
  RolledDie,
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
} from './schema-types.ts';

export type DiceSpec = {
  count: number;
  sides: number;
  keep?: { mode: 'highest' | 'lowest'; count: number } | null;
  bonus?: number;
};

export type DiceRoll = {
  total: number;
  rolls: number[];
  kept: number[];
  dice: RolledDie[];
};

export type HostApiV1 = {
  readonly apiVersion: string;
  readonly locale: string;
  readonly entries: { get: <T = unknown>(id: string) => T | null };
  readonly dice: { roll: (dice: string | DiceSpec) => DiceRoll };
  readonly random: { int: (sides: number) => number };
  readonly localize: (text: LocalizedText | string | null | undefined, locale?: string) => string;
};

export type PluginV1 = {
  deriveStats: (character: CharacterDraft, host: HostApiV1) => DerivedStats;
  resolveRoll: (request: RollRequest, host: HostApiV1) => RollResult;
  validateChoices?: (draft: CharacterDraft, host: HostApiV1) => ChoiceIssue[];
  advanceCost?: (request: AdvanceRequest, host: HostApiV1) => number;
  migrate?: (character: CharacterDraft, fromVersion: string, host: HostApiV1) => CharacterDraft;
  describeRolls?: (request: RollDescriptionRequest, host: HostApiV1) => RollDescription[];
  difficulty?: (request: DifficultyRequest, host: HostApiV1) => DifficultyResult;
  options?: (request: StepRequest, host: HostApiV1) => StepOptions;
  validateStep?: (request: StepRequest, host: HostApiV1) => StepIssue[];
  readStatblock?: (request: StatblockReadRequest, host: HostApiV1) => StatblockData;
  describeStatblock?: (request: StatblockDescribeRequest, host: HostApiV1) => StatblockView;
  describeOptions?: (request: OptionDescriptionRequest, host: HostApiV1) => OptionDescriptions;
  migrateStatblock?: (data: StatblockData, fromVersion: string, host: HostApiV1) => StatblockData;
  statblockChoices?: (request: StatblockReadRequest, host: HostApiV1) => StatblockChoice[];
  crafting?: (request: CraftingRequest, host: HostApiV1) => CraftingRecipes;
  holding?: (request: HoldingRequest, host: HostApiV1) => HoldingAnswer;
  hazard?: (request: HazardRequest, host: HostApiV1) => HazardAnswer;
  additionTerms?: (request: AdditionTermsRequest, host: HostApiV1) => AdditionTerms;
};

export function definePlugin<T extends PluginV1>(plugin: T): T {
  return plugin;
}

export const supportedApiVersions = ['1.65'] as const;

export type PluginBundle = {
  manifest: PluginManifest;
  script: string;
  pack: PluginPack;
};
