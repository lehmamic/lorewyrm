export type GraphQLClient = <T>(query: string, variables?: Record<string, unknown>) => Promise<T>;

type GraphQLResponse = { data?: Record<string, unknown> | null; errors?: { message: string }[] };

export function createGraphQLClient(apiUrl: string, accessToken: string): GraphQLClient {
  return async <T>(query: string, variables: Record<string, unknown> = {}) => {
    const body = await post(apiUrl, accessToken, JSON.stringify({ query, variables }));
    const errors = [...(body.errors ?? []), ...mutationErrors(body.data)];
    if (errors.length > 0) {
      throw new Error(`The server rejected the request: ${errors.map((error) => error.message).join(' ')}`);
    }
    if (!body.data) {
      throw new Error(`${apiUrl} did not answer like the GraphQL endpoint. Is the server up to date?`);
    }
    return body.data as T;
  };
}

async function post(apiUrl: string, accessToken: string, body: string): Promise<GraphQLResponse> {
  let response: Response;
  try {
    response = await fetch(new URL('/graphql', apiUrl), {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body,
      redirect: 'error',
    });
  } catch (error) {
    const { cause, message } = error as Error;
    const reason = cause instanceof Error && cause.message ? cause.message : message;
    throw new Error(`The connection to ${apiUrl} failed (${reason}).`, { cause: error });
  }
  if (response.status === 401) {
    throw new Error('The sign-in is not valid or has expired (401).');
  }

  const text = await response.text();
  try {
    return JSON.parse(text) as GraphQLResponse;
  } catch {
    throw new Error(`${apiUrl} did not answer like the GraphQL endpoint (${response.status}).`);
  }
}

function mutationErrors(data: GraphQLResponse['data']): { message: string }[] {
  return Object.values(data ?? {}).flatMap((payload) =>
    payload && typeof payload === 'object' && 'errors' in payload && Array.isArray(payload.errors)
      ? (payload.errors as { message: string }[])
      : [],
  );
}
