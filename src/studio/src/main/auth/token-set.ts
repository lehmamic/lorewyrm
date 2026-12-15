import { Instant } from '@js-joda/core';

export type TokenSet = {
  accessToken: string;
  refreshToken: string | null;
  idToken: string | null;
  expiresAt: number;
};

export type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in?: number | string;
};

export function toTokenSet(response: TokenResponse, previous?: TokenSet | null): TokenSet {
  const now = Instant.now();
  const expiresIn = Number(response.expires_in);

  return {
    accessToken: response.access_token,
    refreshToken: response.refresh_token ?? previous?.refreshToken ?? null,
    idToken: response.id_token ?? previous?.idToken ?? null,
    expiresAt: (Number.isSafeInteger(expiresIn) && expiresIn > 0 ? now.plusSeconds(expiresIn) : now).toEpochMilli(),
  };
}
