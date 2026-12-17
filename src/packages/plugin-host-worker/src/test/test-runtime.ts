import { hostScripts } from '@dm-tool/system-api/host';
import { testShims } from '@dm-tool/system-api/testing';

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
