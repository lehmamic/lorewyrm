import type { GraphQLResponse } from 'relay-runtime';

import type { FetchGraphQL } from '@lorewyrm/shared';

export const fetchGraphQL: FetchGraphQL = async (request) => (await window.studio.graphql(request)) as GraphQLResponse;
