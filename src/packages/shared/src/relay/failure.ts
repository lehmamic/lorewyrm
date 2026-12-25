import type { FailedPlugin } from '../rule-engine/plugin-error';
import { PluginError } from '../rule-engine/plugin-error';
import { PluginErrorKind } from '../rule-engine/plugin-error-kind';

export const FailureKind = { Refused: 'refused', RulePlugin: 'rulePlugin', Unknown: 'unknown' } as const;

export type Failure =
  | { kind: typeof FailureKind.Refused; message: string }
  | { kind: typeof FailureKind.RulePlugin; plugin: FailedPlugin }
  | { kind: typeof FailureKind.Unknown };

export class MutationError extends Error {
  readonly failure: Failure;

  constructor(failure: Failure, detail: string, options?: ErrorOptions) {
    super(detail, options);
    this.name = 'MutationError';
    this.failure = failure;
  }
}

const refusalCodes = new Set<unknown>(['NOT_FOUND', 'FORBIDDEN', 'INVALID']);

const rulePluginCode = 'RULE_PLUGIN_FAILED';

const unknownFailure: Failure = { kind: FailureKind.Unknown };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function failedPluginOf(value: unknown): FailedPlugin | null {
  if (!isRecord(value) || typeof value.version !== 'string' || !isRecord(value.name)) {
    return null;
  }
  const { en, ...others } = value.name;
  return typeof en === 'string' && Object.values(others).every((text) => typeof text === 'string')
    ? { name: { ...(others as Record<string, string>), en }, version: value.version }
    : null;
}

export function failureOfServerErrors(errors: unknown): Failure {
  const error: unknown = Array.isArray(errors) ? errors[0] : null;
  if (!isRecord(error) || !isRecord(error.extensions)) {
    return unknownFailure;
  }
  const { code, plugin } = error.extensions;
  if (code === rulePluginCode) {
    const failed = failedPluginOf(plugin);
    return failed ? { kind: FailureKind.RulePlugin, plugin: failed } : unknownFailure;
  }
  return refusalCodes.has(code) && typeof error.message === 'string'
    ? { kind: FailureKind.Refused, message: error.message }
    : unknownFailure;
}

export function failureOf(error: unknown): Failure {
  if (error instanceof MutationError) {
    return error.failure;
  }
  if (error instanceof PluginError) {
    return error.plugin && error.kind !== PluginErrorKind.MissingEntry
      ? { kind: FailureKind.RulePlugin, plugin: error.plugin }
      : unknownFailure;
  }
  return isRecord(error) && isRecord(error.source) ? failureOfServerErrors(error.source.errors) : unknownFailure;
}
