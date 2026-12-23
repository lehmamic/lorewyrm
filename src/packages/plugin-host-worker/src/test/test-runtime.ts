import { hostScripts } from '@lorewyrm/plugin-api/host';
import { testShims } from '@lorewyrm/plugin-api/testing/repository';

import { createPluginRuntime } from '../plugin-runtime';

export function createTestRuntime() {
  return createPluginRuntime({ primitives: hostScripts.primitives, shims: [...hostScripts.shims, testShims.v2] });
}

export function callOf(
  pluginId: string,
  operation: 'deriveStats' | 'resolveRoll' | 'validateChoices',
  input: unknown,
  seed = 0,
) {
  return { pluginId, operation, input, seed, locale: 'en', entries: {}, strictEntries: false };
}
