import { renewBrowserSignIn, signInWithBrowser } from './sign-in-with-browser.ts';
import { signInWithClientCredentials } from './sign-in-with-client-credentials.ts';
import { needsRenewal, type TokenSet } from './token-set.ts';

const secretVariable = 'LOREWYRM_PUBLISHER_SECRET';

export type AccessTokenSource = () => Promise<string>;

export function accessTokenSource(issuer: string, environment: NodeJS.ProcessEnv = process.env): AccessTokenSource {
  let tokens: TokenSet | undefined;
  return async () => {
    if (!tokens || needsRenewal(tokens)) {
      tokens = (await renewed(issuer, tokens?.refreshToken)) ?? (await signIn(issuer, environment));
    }
    return tokens.accessToken;
  };
}

async function renewed(issuer: string, refreshToken: string | null | undefined): Promise<TokenSet | null> {
  if (!refreshToken) {
    return null;
  }
  try {
    return await renewBrowserSignIn(issuer, refreshToken);
  } catch {
    return null;
  }
}

function signIn(issuer: string, environment: NodeJS.ProcessEnv): Promise<TokenSet> {
  const secret = environment[secretVariable]?.trim();
  if (secret) {
    return signInWithClientCredentials(issuer, secret);
  }
  if (environment['CI'] && environment['CI'] !== 'false') {
    return Promise.reject(new Error(`${secretVariable} is not set, and nobody can sign in with a browser in CI.`));
  }
  return signInWithBrowser(issuer);
}
