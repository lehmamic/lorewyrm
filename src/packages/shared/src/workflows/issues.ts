import type { StepIssue } from '@lorewyrm/plugin-api';

export const missingNameCode = 'missing-name';

export function choiceError(issues: readonly StepIssue[], key: string): string | undefined {
  return issues.find((issue) => issue.choice === key)?.message;
}

export function valueError(issues: readonly StepIssue[], key: string): string | undefined {
  return issues.find((issue) => issue.value === key)?.message;
}

export function nameError(issues: readonly StepIssue[]): string | undefined {
  return issues.find((issue) => issue.code === missingNameCode)?.message;
}
