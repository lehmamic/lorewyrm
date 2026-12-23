import { connectionProblem } from '../connection-problem.ts';

type ProviderMetadata = { authorization_endpoint: string; token_endpoint: string };

async function requestKeycloak(address: string, options?: RequestInit): Promise<Response> {
  try {
    return await fetch(address, options);
  } catch (error) {
    throw new Error(`The connection to Keycloak at ${address} failed (${connectionProblem(error)}).`, { cause: error });
  }
}

export async function loadProviderMetadata(issuer: string): Promise<ProviderMetadata> {
  const response = await requestKeycloak(`${issuer.replace(/\/+$/, '')}/.well-known/openid-configuration`);
  if (!response.ok) {
    throw new Error(`Keycloak is not reachable at ${issuer} (${response.status}).`);
  }
  return (await response.json()) as ProviderMetadata;
}

export async function requestAccessToken(tokenEndpoint: string, parameters: Record<string, string>): Promise<string> {
  const response = await requestKeycloak(tokenEndpoint, {
    method: 'POST',
    body: new URLSearchParams(parameters),
    redirect: 'error',
  });
  if (!response.ok) {
    throw new Error(`Keycloak rejected the token request (${response.status}).`);
  }
  return ((await response.json()) as { access_token: string }).access_token;
}
