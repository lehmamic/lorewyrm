import { signInWithBrowser } from './sign-in-with-browser.ts';
import { signInWithClientCredentials } from './sign-in-with-client-credentials.ts';

const secretVariable = 'LOREWYRM_PUBLISHER_SECRET';

export function accessTokenFor(issuer: string, environment: NodeJS.ProcessEnv = process.env): Promise<string> {
  const secret = environment[secretVariable]?.trim();
  if (secret) {
    return signInWithClientCredentials(issuer, secret);
  }
  if (environment['CI'] && environment['CI'] !== 'false') {
    return Promise.reject(new Error(`${secretVariable} is not set, and nobody can sign in with a browser in CI.`));
  }
  return signInWithBrowser(issuer);
}
