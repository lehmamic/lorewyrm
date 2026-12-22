import { Instant } from '@js-joda/core';
import { shell } from 'electron';

import type { StudioConfig } from '../studio-config';
import { isLanguageTag } from './is-language-tag';
import { redirectUri, waitForAuthorizationCallback } from './loopback-callback';
import { createPkcePair, createState } from './pkce';
import { TokenRequestError } from './token-request-error';
import { type TokenResponse, type TokenSet, toTokenSet } from './token-set';
import { clearTokens, loadTokens, saveTokens } from './token-store';

type ProviderMetadata = {
  authorization_endpoint: string;
  token_endpoint: string;
  end_session_endpoint: string;
};

export type SessionUser = {
  displayName: string;
  email?: string;
};

const refreshMarginMs = 30 * 1000;
const scopes = 'openid profile email offline_access';

export class OidcSession {
  private metadata: ProviderMetadata | null = null;
  private tokens: TokenSet | null = null;
  private loading: Promise<void> | null = null;
  private saving: Promise<void> = Promise.resolve();
  private refreshing: Promise<TokenSet | null> | null = null;

  constructor(
    private readonly config: StudioConfig,
    private readonly onRejected: () => void,
  ) {}

  async user(): Promise<SessionUser | null> {
    const tokens = await this.currentTokens();
    return tokens ? userFromIdToken(tokens.idToken) : null;
  }

  async savedUser(): Promise<SessionUser | null> {
    await this.load();
    return userFromIdToken(this.tokens?.idToken ?? null);
  }

  async signIn(locale?: unknown): Promise<SessionUser | null> {
    await this.load();
    const metadata = await this.providerMetadata();
    const pkce = createPkcePair();
    const state = createState();

    const authorizationUrl = new URL(metadata.authorization_endpoint);
    authorizationUrl.search = new URLSearchParams({
      client_id: this.config.clientId,
      response_type: 'code',
      scope: scopes,
      redirect_uri: redirectUri(this.config.redirectPort),
      state,
      code_challenge: pkce.challenge,
      code_challenge_method: 'S256',
      ...(isLanguageTag(locale) ? { ui_locales: locale } : {}),
    }).toString();

    const callback = waitForAuthorizationCallback(this.config.redirectPort);
    await shell.openExternal(authorizationUrl.toString());
    const { code, state: returnedState } = await callback;

    if (returnedState !== state) {
      throw new Error('The authorization response does not belong to this sign-in.');
    }

    const response = await this.tokenRequest({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(this.config.redirectPort),
      code_verifier: pkce.verifier,
    });

    await this.store(toTokenSet(response));
    return userFromIdToken(this.tokens?.idToken ?? null);
  }

  async signOut(): Promise<void> {
    await this.load();
    const refreshToken = this.tokens?.refreshToken;
    await this.store(null);

    if (refreshToken) {
      const metadata = await this.providerMetadata();
      await fetch(metadata.end_session_endpoint, {
        method: 'POST',
        body: new URLSearchParams({ client_id: this.config.clientId, refresh_token: refreshToken }),
      }).catch(() => undefined);
    }
  }

  async accessToken(): Promise<string | null> {
    return (await this.currentTokens())?.accessToken ?? null;
  }

  private async currentTokens(): Promise<TokenSet | null> {
    await this.load();

    if (!this.tokens || this.tokens.expiresAt - refreshMarginMs > Instant.now().toEpochMilli()) {
      return this.tokens;
    }

    this.refreshing ??= this.refresh().finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  private load(): Promise<void> {
    this.loading ??= loadTokens().then((tokens) => {
      this.tokens = tokens;
    });
    return this.loading;
  }

  private async refresh(): Promise<TokenSet | null> {
    const previous = this.tokens;
    if (!previous?.refreshToken) {
      await this.reject();
      return null;
    }

    try {
      const response = await this.tokenRequest({ grant_type: 'refresh_token', refresh_token: previous.refreshToken });
      if (this.tokens === previous) {
        await this.store(toTokenSet(response, previous));
      }
      return this.tokens;
    } catch (error) {
      if (this.tokens !== previous) {
        return this.tokens;
      }
      if (error instanceof TokenRequestError && error.isRejection) {
        await this.reject();
      }
      return null;
    }
  }

  private async tokenRequest(parameters: Record<string, string>): Promise<TokenResponse> {
    const metadata = await this.providerMetadata();
    const response = await fetch(metadata.token_endpoint, {
      method: 'POST',
      body: new URLSearchParams({ client_id: this.config.clientId, ...parameters }),
    });

    if (!response.ok) {
      throw new TokenRequestError(response.status);
    }
    return (await response.json()) as TokenResponse;
  }

  private async providerMetadata(): Promise<ProviderMetadata> {
    if (!this.metadata) {
      const response = await fetch(`${this.config.issuer}/.well-known/openid-configuration`);
      if (!response.ok) {
        throw new Error(`Keycloak is not reachable at ${this.config.issuer} (${response.status}).`);
      }
      this.metadata = (await response.json()) as ProviderMetadata;
    }
    return this.metadata;
  }

  private async store(tokens: TokenSet | null): Promise<void> {
    this.tokens = tokens;
    this.saving = this.saving.catch(() => undefined).then(() => (tokens ? saveTokens(tokens) : clearTokens()));
    await this.saving;
  }

  private async reject(): Promise<void> {
    this.onRejected();
    await this.store(null);
  }
}

function userFromIdToken(idToken: string | null): SessionUser | null {
  if (!idToken) {
    return null;
  }

  const payload = JSON.parse(Buffer.from(idToken.split('.')[1] ?? '', 'base64url').toString('utf8')) as {
    name?: string;
    preferred_username?: string;
    email?: string;
    sub: string;
  };

  return {
    displayName: payload.name ?? payload.preferred_username ?? payload.email ?? payload.sub,
    email: payload.email,
  };
}
