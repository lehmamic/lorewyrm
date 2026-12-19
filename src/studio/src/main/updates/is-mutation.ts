import type { GraphQLRequest } from '../api-client';

export function isMutation({ query }: GraphQLRequest): boolean {
  return /^\s*mutation\b/.test(query);
}
