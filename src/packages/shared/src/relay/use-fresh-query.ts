import { useEffect, useState } from 'react';
import { useLazyLoadQuery } from 'react-relay';
import type { GraphQLTaggedNode, OperationType, VariablesOf } from 'relay-runtime';

type FreshQueryOptions = { fetchKey?: string };

export function useFreshQuery<TQuery extends OperationType>(
  query: GraphQLTaggedNode,
  variables: VariablesOf<TQuery>,
  { fetchKey = '' }: FreshQueryOptions = {},
): TQuery['response'] {
  const request = JSON.stringify([variables, fetchKey]);
  const [shown, setShown] = useState<string | null>(null);
  const data = useLazyLoadQuery<TQuery>(query, variables, {
    // Why: Relay asks again when effects rerun. While the policy is `network-only`, that suspends in StrictMode forever.
    fetchPolicy: shown === request ? 'store-or-network' : 'network-only',
    fetchKey,
  });

  useEffect(() => setShown(request), [request]);

  return data;
}
