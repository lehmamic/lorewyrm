import { type GraphQLResponse, Network, RecordSource, Store, type Variables } from 'relay-runtime';

import { AppRelayEnvironment } from './app-relay-environment';
import { isCompleteResponse } from './is-complete-response';
import { createMutationTracker, type MutationTracker } from './mutation-tracker';

export type GraphQLRequest = {
  query: string;
  variables: Variables;
};

export type FetchGraphQL = (request: GraphQLRequest) => Promise<GraphQLResponse>;

const maximumAttempts = 3;

// An entry relation has an id that is unique only within its entry.
const viewScopedTypes = new Set(['CompendiumEntry', 'EntryRelation']);

// Why: an entry differs per campaign and locale, and a payload would overwrite the record of the entity it names.
function getDataID(fieldValue: { readonly id?: string | null }, typeName: string) {
  return viewScopedTypes.has(typeName) || typeName.endsWith('Payload') ? null : fieldValue.id;
}

// Relay joins a refetch to the same query that is still running, so an answer from before a mutation would stay.
async function loadAfterMutations(
  load: () => Promise<GraphQLResponse>,
  mutations: MutationTracker,
): Promise<GraphQLResponse> {
  let finishedMutations = mutations.finished();
  let response = await load();

  for (let attempt = 1; attempt < maximumAttempts && mutations.finished() !== finishedMutations; attempt += 1) {
    finishedMutations = mutations.finished();
    const repeated = await load().catch(() => undefined);

    if (!repeated || !isCompleteResponse(repeated)) {
      return response;
    }
    response = repeated;
  }
  return response;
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

      const request = { query: operation.text, variables };
      return operation.operationKind === 'mutation'
        ? mutations.track(fetchGraphQL(request))
        : loadAfterMutations(() => fetchGraphQL(request), mutations);
    }),
    getDataID,
    store: new Store(new RecordSource()),
  });
}
