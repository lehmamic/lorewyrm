import { describe, expect, it } from 'vitest';

import { findBrowser } from './find-browser.ts';

const only = (program: string) => (path: string) => path === program;

describe('findBrowser', () => {
  it.each([
    ['darwin', { HOME: '/home/ann' }, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],
    ['darwin', { HOME: '/home/ann' }, '/home/ann/Applications/Chromium.app/Contents/MacOS/Chromium'],
    ['win32', { LOCALAPPDATA: 'C:\\Users\\ann' }, 'C:\\Users\\ann\\Google\\Chrome\\Application\\chrome.exe'],
    ['linux', { PATH: '/opt/bin' }, '/opt/bin/chromium-browser'],
  ] as const)('finds the usual place on %s', (platform, env, program) => {
    expect(findBrowser({ platform, env, exists: only(program) })).toBe(program);
  });

  it('takes CHROME_PATH before the usual places', () => {
    expect(findBrowser({ platform: 'linux', env: { CHROME_PATH: '/own/chrome' }, exists: () => true })).toBe(
      '/own/chrome',
    );
  });

  it('does not fall back when CHROME_PATH points to nothing', () => {
    expect(() =>
      findBrowser({
        platform: 'linux',
        env: { CHROME_PATH: '/gone', PATH: '/usr/bin' },
        exists: (path) => path !== '/gone',
      }),
    ).toThrow('CHROME_PATH points to /gone');
  });

  it('says to install one or to set CHROME_PATH', () => {
    expect(() => findBrowser({ platform: 'linux', env: {}, exists: () => false })).toThrow(
      'No Chrome or Chromium found. Install one, or set CHROME_PATH to its program.',
    );
  });
});
