import { Environment, type GraphQLResponse, Network, RecordSource, Store, type Variables } from 'relay-runtime';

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

export function createRelayEnvironment(fetchGraphQL: FetchGraphQL): Environment {
  return new Environment({
    network: Network.create((operation, variables) => {
      if (!operation.text) {
        throw new Error(`The operation ${operation.name} has no query text.`);
      }

      return fetchGraphQL({ query: operation.text, variables });
    }),
    getDataID,
    store: new Store(new RecordSource()),
  });
}
