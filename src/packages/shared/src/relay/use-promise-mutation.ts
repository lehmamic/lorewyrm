import { useCallback } from 'react';
import { useMutation, type UseMutationConfig } from 'react-relay';
import type { GraphQLTaggedNode, MutationParameters } from 'relay-runtime';

export class MutationError extends Error {}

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
            const message = errors?.[0]?.message ?? errorsOf(response)?.find((error) => error.message)?.message;

            if (message) {
              reject(new MutationError(message));
              return;
            }

            resolve(response);
          },
          onError: reject,
        });
      }),
    [commit, config?.updater, errorsOf],
  );

  return { execute, isProcessing };
}
