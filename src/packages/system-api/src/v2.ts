import type { DerivedStats, RollResult } from './model';

export type DiceSpecV2 = {
  count: number;
  sides: number;
  keep?: { mode: 'highest' | 'lowest'; count: number };
  bonus?: number;
};

export type DiceRollV2 = { total: number; rolls: number[]; kept: number[] };

export type HostApiV2 = {
  apiVersion: '2.0';
  entries: { get: <T = unknown>(id: string) => T | null };
  dice: { roll: (spec: DiceSpecV2) => DiceRollV2 };
};

export type PluginV2<TCharacter = unknown, TRequest = unknown> = {
  deriveStats: (character: TCharacter) => DerivedStats;
  resolveRoll: (request: TRequest) => RollResult;
};
