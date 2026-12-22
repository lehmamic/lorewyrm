import { type GraphQLResponse, Network, RecordSource, Store, type Variables } from 'relay-runtime';

import { AppRelayEnvironment } from './app-relay-environment';
import { createMutationTracker } from './mutation-tracker';

export type GraphQLRequest = {
  query: string;
  variables: Variables;
};

export type FetchGraphQL = (request: GraphQLRequest) => Promise<GraphQLResponse>;

const viewScopedTypes = new Set(['CompendiumEntry']);

// The same entry id has other content per campaign and locale, so those records are kept per query path.
// A delete payload carries the id of the deleted entity and would overwrite its record.
function getDataID(fieldValue: { readonly id?: string | null }, typeName: string) {
  return viewScopedTypes.has(typeName) || typeName.endsWith('Payload') ? null : fieldValue.id;
}

export function createRelayEnvironment(fetchGraphQL: FetchGraphQL): AppRelayEnvironment {
  const mutations = createMutationTracker();

  return new AppRelayEnvironment({
    fetchGraphQL,
    mutations,
    network: Network.create((operation, variables) => {
      if (!operation.text) {
        throw new Error(`The operation ${operation.name} has no query text.`);
      }

      const response = fetchGraphQL({ query: operation.text, variables });
      return operation.operationKind === 'mutation' ? mutations.track(response) : response;
    }),
    getDataID,
    store: new Store(new RecordSource()),
  });
}
