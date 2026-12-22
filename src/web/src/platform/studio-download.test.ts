import { describe, expect, it } from 'vitest';

import { studioDownloadUrlFor } from './studio-download';

const urlOn = (platform: string, maxTouchPoints: number) =>
  studioDownloadUrlFor({ platform, maxTouchPoints } as Navigator);

describe('studioDownloadUrlFor', () => {
  it('gives the newest stable version on a Mac', () => {
    expect(urlOn('MacIntel', 0)).toBe(
      'https://github.com/lehmamic/lorewyrm/releases/latest/download/Lorewyrm-Studio-mac.dmg',
    );
  });

  it.each([
    ['iPad in desktop mode', 'MacIntel', 5],
    ['iPad', 'iPad', 5],
    ['iPhone', 'iPhone', 5],
    ['Windows', 'Win32', 0],
    ['Linux', 'Linux x86_64', 0],
  ])('gives nothing on %s', (_device, platform, maxTouchPoints) => {
    expect(urlOn(platform, maxTouchPoints)).toBeNull();
  });
});
