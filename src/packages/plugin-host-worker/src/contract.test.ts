import { describe, expect, it } from 'vitest';

import { pluginKey } from '@lorewyrm/plugin-api';
import { findPluginDirectories, verifyPluginContract } from '@lorewyrm/plugin-api/testing';
import { PluginError } from '@lorewyrm/shared/rule-engine';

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
