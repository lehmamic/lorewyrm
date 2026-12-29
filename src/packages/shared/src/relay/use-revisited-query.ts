import { useEffect, useState } from 'react';
import { useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import {
  type Environment,
  getRequest,
  type GraphQLTaggedNode,
  type OperationType,
  type VariablesOf,
} from 'relay-runtime';

type RevisitedQueryOptions = { fetchKey?: string | number };

const visitsByEnvironment = new WeakMap<Environment, Map<string, number>>();

function visitsOf(environment: Environment): Map<string, number> {
  const visits = visitsByEnvironment.get(environment) ?? new Map<string, number>();
  visitsByEnvironment.set(environment, visits);
  return visits;
}

// Why: an answer that comes after leaving stays in Relay's query cache for good, so each visit has a key of its own.
export function useRevisitedQuery<TQuery extends OperationType>(
  query: GraphQLTaggedNode,
  variables: VariablesOf<TQuery>,
  { fetchKey = '' }: RevisitedQueryOptions = {},
): TQuery['response'] {
  const environment = useRelayEnvironment();
  const request = JSON.stringify([getRequest(query).params.name, variables, fetchKey]);
  const currentVisit = () => ({ environment, request, number: visitsOf(environment).get(request) ?? 0 });
  const [shown, setShown] = useState(currentVisit);
  const isSameVisit = shown.request === request && shown.environment === environment;
  const visit = isSameVisit ? shown : currentVisit();

  if (!isSameVisit) {
    setShown(visit);
  }

  useEffect(
    () => () => {
      const visits = visitsOf(environment);
      visits.set(request, (visits.get(request) ?? 0) + 1);
    },
    [environment, request],
  );

  return useLazyLoadQuery<TQuery>(query, variables, {
    fetchPolicy: 'store-and-network',
    fetchKey: `${visit.number}:${fetchKey}`,
  });
}
