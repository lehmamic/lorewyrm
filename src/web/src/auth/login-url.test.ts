import { afterEach, describe, expect, it } from 'vitest';

import { loginUrl } from './login-url';

describe('loginUrl', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('returns to the open page and passes the language', () => {
    window.history.replaceState(null, '', '/worlds?tab=a&b=c');

    const url = new URL(loginUrl('de'), window.location.origin);

    expect(url.pathname).toBe('/bff/login');
    expect(Object.fromEntries(url.searchParams)).toEqual({ returnUrl: '/worlds?tab=a&b=c', locale: 'de' });
  });
});
