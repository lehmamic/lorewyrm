import { loadProviderMetadata, requestAccessToken } from './provider-metadata.ts';

const clientId = 'lorewyrm-publisher';

export async function signInWithClientCredentials(issuer: string, secret: string): Promise<string> {
  const metadata = await loadProviderMetadata(issuer);
  return requestAccessToken(metadata.token_endpoint, {
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: secret,
  });
}
