import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { useMeasures } from '../measures/use-measures';
import { FailureKind, failureOf } from '../relay/failure';
import { useLocalize } from '../rule-engine/use-localize';

export type ErrorMessageOptions = { kept?: string };

export function useErrorMessage() {
  const { t } = useLingui();
  const localize = useLocalize();
  const { text } = useMeasures();

  return useCallback(
    (error: unknown, { kept }: ErrorMessageOptions = {}): string => {
      const failure = failureOf(error);
      if (failure.kind === FailureKind.Refused) {
        return failure.message;
      }
      if (failure.kind === FailureKind.RulePlugin) {
        const name = text(localize(failure.plugin.name));
        const { version } = failure.plugin;
        const sentence = t`The rule plugin ${name} ${version} could not finish the check. This is not because of your input.`;
        return kept ? `${sentence} ${kept}` : sentence;
      }
      return t`Something went wrong. Check your connection and try again.`;
    },
    [localize, t, text],
  );
}
