import { describe, expect, it } from 'vitest';

import { PluginError } from '../rule-engine/plugin-error';
import { PluginErrorKind } from '../rule-engine/plugin-error-kind';
import { failedPlugin } from '../test/failed-answers';
import { failureOf, failureOfServerErrors, MutationError } from './failure';

const unknown = { kind: 'unknown' };
const rulePlugin = { kind: 'rulePlugin', plugin: failedPlugin };

const serverError = (code: unknown, more: Record<string, unknown> = {}) => [
  { message: 'Text of the server.', extensions: { code, ...more } },
];

const pluginError = (kind: PluginErrorKind, plugin?: typeof failedPlugin) =>
  new PluginError(kind, 'reed-rules@1.2.0', 'validateStep', 'detail', [], plugin);

describe('failureOfServerErrors', () => {
  it.each(['NOT_FOUND', 'FORBIDDEN', 'INVALID'])('keeps the sentence of a refusal with the code %s', (code) => {
    expect(failureOfServerErrors(serverError(code))).toEqual({ kind: 'refused', message: 'Text of the server.' });
  });

  it('names the plugin that stopped', () => {
    expect(failureOfServerErrors(serverError('RULE_PLUGIN_FAILED', { plugin: { id: 'x', ...failedPlugin } }))).toEqual(
      rulePlugin,
    );
  });

  it.each([
    ['no errors', undefined],
    ['an empty list', []],
    ['an error without a code', [{ message: 'Unexpected Execution Error' }]],
    ['a code of the GraphQL library', serverError('HC0016')],
    ['a plugin failure without a plugin', serverError('RULE_PLUGIN_FAILED')],
    ['a plugin without an English name', serverError('RULE_PLUGIN_FAILED', { plugin: { name: {}, version: '1' } })],
    ['a plugin without a version', serverError('RULE_PLUGIN_FAILED', { plugin: { name: { en: 'A' } } })],
  ])('does not show %s', (_, errors) => {
    expect(failureOfServerErrors(errors)).toEqual(unknown);
  });
});

describe('failureOf', () => {
  it('reads the failure of a mutation', () => {
    const failure = { kind: 'refused', message: 'Choose a background.' } as const;

    expect(failureOf(new MutationError(failure, failure.message))).toEqual(failure);
  });

  it('reads the errors Relay keeps at the source of an error', () => {
    const error = Object.assign(new Error('No data returned for operation `a`'), {
      source: { errors: serverError('NOT_FOUND') },
    });

    expect(failureOf(error)).toEqual({ kind: 'refused', message: 'Text of the server.' });
  });

  it.each([PluginErrorKind.Timeout, PluginErrorKind.MemoryLimit, PluginErrorKind.ScriptError])(
    'names the plugin of the browser that stopped with %s',
    (kind) => {
      expect(failureOf(pluginError(kind, failedPlugin))).toEqual(rulePlugin);
    },
  );

  it.each([
    ['a lost connection', new TypeError('Failed to fetch')],
    ['a missing entry', pluginError(PluginErrorKind.MissingEntry, failedPlugin)],
    ['a plugin failure without a plugin', pluginError(PluginErrorKind.ScriptError)],
    ['a text', 'boom'],
    ['nothing', undefined],
  ])('blames nobody for %s', (_, error) => {
    expect(failureOf(error)).toEqual(unknown);
  });
});
