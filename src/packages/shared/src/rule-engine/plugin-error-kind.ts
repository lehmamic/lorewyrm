export const PluginErrorKind = {
  Timeout: 'timeout' as PluginErrorKind,
  MemoryLimit: 'memory-limit' as PluginErrorKind,
  RecursionLimit: 'recursion-limit' as PluginErrorKind,
  ScriptError: 'script-error' as PluginErrorKind,
  UnsupportedApi: 'unsupported-api' as PluginErrorKind,
  UnknownPlugin: 'unknown-plugin' as PluginErrorKind,
  MissingEntry: 'missing-entry' as PluginErrorKind,
};
export type PluginErrorKind =
  | 'timeout'
  | 'memory-limit'
  | 'recursion-limit'
  | 'script-error'
  | 'unsupported-api'
  | 'unknown-plugin'
  | 'missing-entry';
