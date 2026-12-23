import { useEffect } from 'react';
import { fetchQuery, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import type { GraphQLTaggedNode, OperationType, VariablesOf } from 'relay-runtime';

export const pollingInterval = 3000;

export function usePollingQuery<TQuery extends OperationType>(
  query: GraphQLTaggedNode,
  variables: VariablesOf<TQuery>,
  isActive: (data: TQuery['response']) => boolean,
): TQuery['response'] {
  const environment = useRelayEnvironment();
  const data = useLazyLoadQuery<TQuery>(query, variables, { fetchPolicy: 'store-and-network' });
  const isPolling = isActive(data);
  const request = JSON.stringify(variables);

  useEffect(() => {
    if (!isPolling) {
      return;
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchQuery<TQuery>(environment, query, JSON.parse(request) as VariablesOf<TQuery>).subscribe({
          error: () => undefined,
        });
      }
    }, pollingInterval);
    return () => window.clearInterval(timer);
  }, [environment, isPolling, query, request]);

  return data;
}
