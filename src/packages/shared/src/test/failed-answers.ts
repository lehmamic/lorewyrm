import type { GraphQLResponse } from 'relay-runtime';

import type { FetchGraphQL } from '../relay/create-relay-environment';

export const failedPlugin = { name: { en: 'Reed Rules', de: 'Schilfregeln' }, version: '1.2.0' };

export function failedAnswer(message: string, extensions?: Record<string, unknown>): GraphQLResponse {
  return { data: null, errors: [{ message, ...(extensions && { extensions }) }] } as unknown as GraphQLResponse;
}

export const abortedPluginAnswer = failedAnswer('The rule plugin Reed Rules 1.2.0 could not finish the check.', {
  code: 'RULE_PLUGIN_FAILED',
  plugin: { id: 'reed-rules', ...failedPlugin },
});

export const unexpectedAnswer = failedAnswer('Unexpected Execution Error');

export function answering(api: FetchGraphQL, answers: Record<string, GraphQLResponse | Error>): FetchGraphQL {
  return async (request) => {
    const operation = /(?:query|mutation) (\w+)/.exec(request.query)![1]!;
    const answer = Object.hasOwn(answers, operation) ? answers[operation]! : await api(request);
    if (answer instanceof Error) {
      throw answer;
    }
    return answer;
  };
}
