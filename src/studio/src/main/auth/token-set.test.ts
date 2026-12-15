import { Instant } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type TokenSet, toTokenSet } from './token-set';

const now = Instant.parse('2027-01-16T19:00:00Z');

describe('toTokenSet', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now.toEpochMilli());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('expires after expires_in seconds', () => {
    const tokens = toTokenSet({ access_token: 'access', expires_in: 300 });

    expect(tokens.expiresAt).toBe(now.plusSeconds(300).toEpochMilli());
  });

  it('accepts expires_in as a numeric string', () => {
    const tokens = toTokenSet({ access_token: 'access', expires_in: '300' });

    expect(tokens.expiresAt).toBe(now.plusSeconds(300).toEpochMilli());
  });

  it.each([
    ['missing', undefined],
    ['fractional', 300.5],
    ['not numeric', 'soon'],
    ['negative', -5],
  ])('treats a %s expires_in as already expired', (_, expiresIn) => {
    const tokens = toTokenSet({ access_token: 'access', expires_in: expiresIn });

    expect(tokens.expiresAt).toBe(now.toEpochMilli());
  });

  it('keeps the previous refresh and id token when the response has none', () => {
    const previous: TokenSet = { accessToken: 'old', refreshToken: 'refresh', idToken: 'id', expiresAt: 0 };

    const tokens = toTokenSet({ access_token: 'access', expires_in: 300 }, previous);

    expect(tokens).toEqual({
      accessToken: 'access',
      refreshToken: 'refresh',
      idToken: 'id',
      expiresAt: now.plusSeconds(300).toEpochMilli(),
    });
  });

  it('prefers the tokens of the response', () => {
    const previous: TokenSet = { accessToken: 'old', refreshToken: 'refresh', idToken: 'id', expiresAt: 0 };

    const tokens = toTokenSet(
      { access_token: 'access', refresh_token: 'new-refresh', id_token: 'new-id', expires_in: 300 },
      previous,
    );

    expect(tokens.refreshToken).toBe('new-refresh');
    expect(tokens.idToken).toBe('new-id');
  });
});
