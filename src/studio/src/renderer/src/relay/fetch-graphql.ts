import type { FetchGraphQL } from '@dm-tool/shared';
import type { GraphQLResponse } from 'relay-runtime';

export const fetchGraphQL: FetchGraphQL = async (request) =>
  (await window.studio.graphql(request)) as GraphQLResponse;
