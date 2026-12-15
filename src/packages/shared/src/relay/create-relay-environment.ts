import { Environment, type GraphQLResponse, Network, RecordSource, Store, type Variables } from 'relay-runtime';

export type GraphQLRequest = {
  query: string;
  variables: Variables;
};

export type FetchGraphQL = (request: GraphQLRequest) => Promise<GraphQLResponse>;

export function createRelayEnvironment(fetchGraphQL: FetchGraphQL): Environment {
  return new Environment({
    network: Network.create((operation, variables) => {
      if (!operation.text) {
        throw new Error(`The operation ${operation.name} has no query text.`);
      }

      return fetchGraphQL({ query: operation.text, variables });
    }),
    store: new Store(new RecordSource()),
  });
}
