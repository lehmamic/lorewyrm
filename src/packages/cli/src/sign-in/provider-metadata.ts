import { connectionProblem } from '../connection-problem.ts';
import { type TokenResponse, type TokenSet, toTokenSet } from './token-set.ts';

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

export async function requestTokens(tokenEndpoint: string, parameters: Record<string, string>): Promise<TokenSet> {
  const response = await requestKeycloak(tokenEndpoint, {
    method: 'POST',
    body: new URLSearchParams(parameters),
    redirect: 'error',
  });
  if (!response.ok) {
    throw new Error(`Keycloak rejected the token request (${response.status}).`);
  }
  return toTokenSet((await response.json()) as TokenResponse);
}
