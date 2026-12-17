import type { DerivedStats, PluginBundle, RollResult } from '@dm-tool/system-api';

export type { DerivedStats, PluginBundle, RollResult };

export type PluginHost = {
  load: (bundle: PluginBundle) => Promise<void>;
  deriveStats: (pluginId: string, character: unknown) => Promise<DerivedStats>;
  resolveRoll: (pluginId: string, request: unknown, seed: number) => Promise<RollResult>;
  dispose: () => void;
};

export type CreatePluginHost = () => PluginHost;
