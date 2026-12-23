import { loadProviderMetadata, requestTokens } from './provider-metadata.ts';
import type { TokenSet } from './token-set.ts';

const clientId = 'lorewyrm-publisher';

export async function signInWithClientCredentials(issuer: string, secret: string): Promise<TokenSet> {
  const metadata = await loadProviderMetadata(issuer);
  return requestTokens(metadata.token_endpoint, {
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: secret,
  });
}
