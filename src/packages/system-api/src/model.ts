export type AbilityScore = { score: number; modifier: number };

export type DerivedStats = {
  abilities: Record<string, AbilityScore>;
  proficiencyBonus: number;
  hitPoints: { max: number };
  armorClass: number;
};

export type RollOutcome = 'critical-success' | 'success' | 'failure' | 'critical-failure';

export type RollResult = {
  kind: string;
  total: number;
  natural: number;
  outcome: RollOutcome;
};

export type PluginOperation = 'deriveStats' | 'resolveRoll';

export type PluginManifest = {
  id: string;
  version: string;
  api: string;
};

export type PluginBundle = {
  manifest: PluginManifest;
  source: string;
  entries: Record<string, unknown>;
};
