import { describe, expect, it } from 'vitest';

import { PluginError } from '@dm-tool/shared/rule-engine';
import { pluginKey } from '@dm-tool/system-api';
import { findPluginDirectories, verifyPluginContract } from '@dm-tool/system-api/testing';

import { createTestRuntime } from './test/test-runtime';

const plugins = findPluginDirectories();

describe('plugin contract in the worker runtime', () => {
  it.each(plugins.map((plugin) => [plugin.bundle.manifest.id, plugin] as const))('holds for %s', (_, plugin) => {
    const runtime = createTestRuntime();
    runtime.load(plugin.bundle);

    const failures = verifyPluginContract(plugin.bundle, plugin.golden, (bundle, testCase) => {
      try {
        return runtime.call({
          pluginId: pluginKey(bundle.manifest),
          operation: testCase.operation,
          input: testCase.input,
          seed: testCase.seed,
          locale: testCase.locale ?? 'en',
          entries: {},
          strictEntries: false,
        });
      } catch (error) {
        throw error instanceof PluginError ? new Error(error.detail) : error;
      }
    });

    expect(failures).toEqual([]);
  });
});
