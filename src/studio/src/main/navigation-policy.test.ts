import { describe, expect, it } from 'vitest';

import { isAppUrl, isExternalHttpUrl } from './navigation-policy';

describe('navigation policy', () => {
  it('opens only http and https urls externally', () => {
    expect(isExternalHttpUrl('https://example.com/wiki')).toBe(true);
    expect(isExternalHttpUrl('http://example.com')).toBe(true);
    expect(isExternalHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isExternalHttpUrl('file:///etc/passwd')).toBe(false);
    expect(isExternalHttpUrl('mailto:gm@example.com')).toBe(false);
    expect(isExternalHttpUrl('not a url')).toBe(false);
  });

  it('keeps navigation inside the packaged renderer', () => {
    const appUrl = 'file:///Applications/Studio.app/renderer/index.html';

    expect(isAppUrl('file:///Applications/Studio.app/renderer/index.html#/campaigns/abc', appUrl)).toBe(true);
    expect(isAppUrl('file:///campaigns/abc', appUrl)).toBe(false);
    expect(isAppUrl('https://example.com', appUrl)).toBe(false);
  });

  it('keeps navigation inside the dev server origin', () => {
    const appUrl = 'http://localhost:5173';

    expect(isAppUrl('http://localhost:5173/#/worlds', appUrl)).toBe(true);
    expect(isAppUrl('http://localhost:5174/', appUrl)).toBe(false);
    expect(isAppUrl('https://evil.example/', appUrl)).toBe(false);
  });
});
