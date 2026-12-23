import { spawn } from 'node:child_process';

import { createPkcePair, createState, redirectUri, waitForAuthorizationCallback } from '@lorewyrm/browser-sign-in';

import { loadProviderMetadata, requestTokens } from './provider-metadata.ts';
import type { TokenSet } from './token-set.ts';

const clientId = 'lorewyrm-studio';
const redirectPort = 47813;

export async function signInWithBrowser(issuer: string): Promise<TokenSet> {
  const metadata = await loadProviderMetadata(issuer);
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

  return requestTokens(metadata.token_endpoint, {
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri(redirectPort),
    code_verifier: pkce.verifier,
  });
}

export async function renewBrowserSignIn(issuer: string, refreshToken: string): Promise<TokenSet> {
  const metadata = await loadProviderMetadata(issuer);
  return requestTokens(metadata.token_endpoint, {
    client_id: clientId,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });
}

function openBrowser(url: string): void {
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
