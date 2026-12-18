import { spawn } from 'node:child_process';

import { redirectUri, waitForAuthorizationCallback } from '../src/studio/src/main/auth/loopback-callback.ts';
import { createPkcePair, createState } from '../src/studio/src/main/auth/pkce.ts';

export type UploadTarget = { issuer: string; apiUrl: string };

type ProviderMetadata = { authorization_endpoint: string; token_endpoint: string };

const clientId = 'lorewyrm-studio';
const redirectPort = 47813;

const targets: Record<string, UploadTarget> = {
  local: {
    issuer: 'https://auth.lehmamic.ch/realms/lorewyrm-local',
    apiUrl: 'http://localhost:5280',
  },
  production: {
    issuer: 'https://auth.lehmamic.ch/realms/lorewyrm',
    apiUrl: 'https://lorewyrm.lehmamic.ch',
  },
};

export function uploadTarget(name: string, environment: NodeJS.ProcessEnv = process.env): UploadTarget {
  const defaults = targets[name];
  if (!defaults) {
    throw new Error(`Unknown target "${name}", use ${Object.keys(targets).join(' or ')}.`);
  }

  const target = {
    issuer: environment['DMTOOL_ISSUER'] ?? defaults.issuer,
    apiUrl: environment['DMTOOL_API_URL'] ?? defaults.apiUrl,
  };
  for (const address of [target.issuer, target.apiUrl]) {
    const { protocol, hostname } = new URL(address);
    if (protocol !== 'https:' && !(protocol === 'http:' && ['localhost', '127.0.0.1'].includes(hostname))) {
      throw new Error(`${address} must use https; plain http is only allowed for localhost.`);
    }
  }
  return target;
}

export async function signIn(issuer: string): Promise<string> {
  const discovery = await fetch(`${issuer}/.well-known/openid-configuration`);
  if (!discovery.ok) {
    throw new Error(`Keycloak is not reachable at ${issuer} (${discovery.status}).`);
  }
  const metadata = (await discovery.json()) as ProviderMetadata;
  const pkce = createPkcePair();
  const state = createState();

  const authorizationUrl = new URL(metadata.authorization_endpoint);
  authorizationUrl.search = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    scope: 'openid profile email',
    redirect_uri: redirectUri(redirectPort),
    state,
    code_challenge: pkce.challenge,
    code_challenge_method: 'S256',
  }).toString();

  const callback = waitForAuthorizationCallback(redirectPort);
  console.log(`Sign in with your browser:\n${authorizationUrl.toString()}`);
  openBrowser(authorizationUrl.toString());
  const { code, state: returnedState } = await callback;
  if (returnedState !== state) {
    throw new Error('The authorization response does not belong to this sign-in.');
  }

  const response = await fetch(metadata.token_endpoint, {
    method: 'POST',
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(redirectPort),
      code_verifier: pkce.verifier,
    }),
  });
  if (!response.ok) {
    throw new Error(`Keycloak rejected the token request (${response.status}).`);
  }
  return ((await response.json()) as { access_token: string }).access_token;
}

export function openBrowser(url: string): void {
  const [command, ...args] =
    process.platform === 'darwin'
      ? ['open', url]
      : process.platform === 'win32'
        ? ['rundll32', 'url.dll,FileProtocolHandler', url]
        : ['xdg-open', url];
  spawn(command!, args, { stdio: 'ignore', detached: true })
    .on('error', () => console.log('The browser did not open, use the address above.'))
    .unref();
}
