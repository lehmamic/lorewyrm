import type { GraphQLResponse, GraphQLSingularResponse } from 'relay-runtime';

export function isCompleteResponse(response: GraphQLResponse): response is GraphQLSingularResponse {
  return 'data' in response && Boolean(response.data) && !('errors' in response && response.errors?.length);
}
