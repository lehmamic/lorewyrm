export type DiceRollV1 = { total: number; rolls: number[] };

export type HostApiV1 = {
  apiVersion: '1.0';
  entries: { get: <T = unknown>(id: string) => T | null };
  dice: { roll: (expression: string) => DiceRollV1 };
};

export type DerivedStatsV1 = {
  abilities: Record<string, { score: number; modifier: number }>;
  proficiencyBonus: number;
  hitPoints: number;
  armorClass: number;
};

export type RollResultV1 = {
  kind: string;
  total: number;
  natural: number;
  success: boolean;
  critical: boolean;
};

export type PluginV1<TCharacter = unknown, TRequest = unknown> = {
  deriveStats: (character: TCharacter) => DerivedStatsV1;
  resolveRoll: (request: TRequest) => RollResultV1;
};
