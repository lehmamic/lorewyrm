import { Instant } from '@js-joda/core';

export type TokenSet = { accessToken: string; refreshToken: string | null; expiresAt: Instant };

export type TokenResponse = { access_token: string; refresh_token?: string; expires_in?: number };

const renewalMarginSeconds = 30;

export function toTokenSet({ access_token, refresh_token, expires_in }: TokenResponse): TokenSet {
  return {
    accessToken: access_token,
    refreshToken: refresh_token ?? null,
    expiresAt: Instant.now().plusSeconds(expires_in ?? 0),
  };
}

export function needsRenewal({ expiresAt }: TokenSet): boolean {
  return !expiresAt.minusSeconds(renewalMarginSeconds).isAfter(Instant.now());
}
