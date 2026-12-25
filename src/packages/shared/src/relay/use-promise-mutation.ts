import { useCallback } from 'react';
import { useMutation, type UseMutationConfig } from 'react-relay';
import type { GraphQLTaggedNode, MutationParameters } from 'relay-runtime';

import { FailureKind, failureOf, failureOfServerErrors, MutationError } from './failure';

export type PayloadErrors = ReadonlyArray<{ readonly message?: string }> | null | undefined;

export function usePromiseMutation<TMutation extends MutationParameters>(
  mutation: GraphQLTaggedNode,
  errorsOf: (response: TMutation['response']) => PayloadErrors,
  config?: Pick<UseMutationConfig<TMutation>, 'updater'>,
) {
  const [commit, isProcessing] = useMutation<TMutation>(mutation);

  const execute = useCallback(
    (variables: TMutation['variables']) =>
      new Promise<TMutation['response']>((resolve, reject) => {
        commit({
          variables,
          updater: config?.updater,
          onCompleted: (response, errors) => {
            if (errors?.[0]) {
              reject(new MutationError(failureOfServerErrors(errors), errors[0].message));
              return;
            }
            const message = errorsOf(response)?.find((error) => error.message)?.message;
            if (message) {
              reject(new MutationError({ kind: FailureKind.Refused, message }, message));
              return;
            }

            resolve(response);
          },
          onError: (error) => reject(new MutationError(failureOf(error), error.message, { cause: error })),
        });
      }),
    [commit, config?.updater, errorsOf],
  );

  return { execute, isProcessing };
}
