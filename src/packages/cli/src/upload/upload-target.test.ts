import { describe, expect, it } from 'vitest';

import { uploadTarget } from './upload-target.ts';

describe('uploadTarget', () => {
  it('knows local and production', () => {
    expect(uploadTarget('local', {}).apiUrl).toBe('http://localhost:5280');
    expect(uploadTarget('production', {}).issuer).toBe('https://auth.lehmamic.ch/realms/lorewyrm');
  });

  it('takes overrides, the new names first, and ignores empty ones', () => {
    const old = { DMTOOL_API_URL: 'http://127.0.0.1:9000', DMTOOL_ISSUER: 'https://old.example.com' };

    expect(uploadTarget('local', old)).toEqual({ issuer: 'https://old.example.com', apiUrl: 'http://127.0.0.1:9000' });
    expect(uploadTarget('local', { ...old, LOREWYRM_API_URL: 'https://new.example.com', LOREWYRM_ISSUER: '' })).toEqual(
      {
        issuer: 'https://old.example.com',
        apiUrl: 'https://new.example.com',
      },
    );
  });

  it.each([
    { DMTOOL_API_URL: 'http://example.com' },
    { LOREWYRM_API_URL: 'http://example.com' },
    { LOREWYRM_ISSUER: 'http://example.com/realms/test' },
  ])('refuses plain http outside localhost: %o', (environment) => {
    expect(() => uploadTarget('production', environment)).toThrow('must use https');
  });

  it('refuses an unknown target and a broken address', () => {
    expect(() => uploadTarget('staging', {})).toThrow('Unknown target');
    expect(() => uploadTarget('constructor', {})).toThrow('Unknown target');
    expect(() => uploadTarget('local', { LOREWYRM_API_URL: 'example' })).toThrow('no valid address');
  });
});
