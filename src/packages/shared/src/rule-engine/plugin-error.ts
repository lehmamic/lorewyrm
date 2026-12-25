import type { LocalizedText } from '@lorewyrm/plugin-api';

import type { PluginErrorKind } from './plugin-error-kind';

export type FailedPlugin = { name: LocalizedText; version: string };

export class PluginError extends Error {
  readonly kind: PluginErrorKind;
  readonly pluginId: string;
  readonly operation: string;
  readonly detail: string;
  readonly missingEntries: string[];
  readonly plugin: FailedPlugin | undefined;

  constructor(
    kind: PluginErrorKind,
    pluginId: string,
    operation: string,
    detail: string,
    missingEntries: string[] = [],
    plugin?: FailedPlugin,
  ) {
    super(`Plugin ${pluginId} (${operation}): ${detail}`);
    this.name = 'PluginError';
    this.kind = kind;
    this.pluginId = pluginId;
    this.operation = operation;
    this.detail = detail;
    this.missingEntries = missingEntries;
    this.plugin = plugin;
  }
}
