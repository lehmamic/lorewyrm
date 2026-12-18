import { vi } from 'vitest';

import type { PluginHost } from '../rule-engine/plugin-host';

export function createTestPluginHost(overrides: Partial<PluginHost> = {}): PluginHost {
  return {
    load: vi.fn(() => Promise.resolve()),
    deriveStats: vi.fn(),
    resolveRoll: vi.fn(),
    validateChoices: vi.fn(),
    describeRolls: vi.fn(),
    difficulty: vi.fn(),
    dispose: vi.fn(),
    ...overrides,
  };
}
