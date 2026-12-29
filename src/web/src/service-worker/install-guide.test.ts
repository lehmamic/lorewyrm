import { describe, expect, it } from 'vitest';

import { InstallGuide, installGuideFor } from './install-guide';

const webKit = 'AppleWebKit/605.1.15 (KHTML, like Gecko)';
const blink = 'AppleWebKit/537.36 (KHTML, like Gecko)';

describe('installGuideFor', () => {
  it.each([
    ['iPhone', `(iPhone; CPU iPhone OS 18_0) ${webKit} Version/18.0 Safari/604.1`, 'iPhone', 5, InstallGuide.Ios],
    ['iPad in desktop mode', `(Macintosh) ${webKit} Version/18.0 Safari/605.1.15`, 'MacIntel', 5, InstallGuide.Ios],
    ['Safari on a Mac', `(Macintosh) ${webKit} Version/18.0 Safari/605.1.15`, 'MacIntel', 0, InstallGuide.MacSafari],
    ['Chrome on a Mac', `(Macintosh) ${blink} Chrome/131.0 Safari/537.36`, 'MacIntel', 0, InstallGuide.Chromium],
    ['Edge', `(Windows NT 10.0) ${blink} Chrome/131.0 Safari/537.36 Edg/131.0`, 'Win32', 0, InstallGuide.Chromium],
    ['Android', `(Linux; Android 15) ${blink} Chrome/131.0 Mobile Safari/537.36`, 'Linux', 5, InstallGuide.Android],
    ['Firefox', '(Windows NT 10.0; rv:133.0) Gecko/20100101 Firefox/133.0', 'Win32', 0, InstallGuide.Other],
    ['Firefox on a Mac', '(Macintosh; rv:133.0) Gecko/20100101 Firefox/133.0', 'MacIntel', 0, InstallGuide.Other],
  ])('knows %s', (_browser, userAgent, platform, maxTouchPoints, guide) => {
    expect(installGuideFor({ userAgent: `Mozilla/5.0 ${userAgent}`, platform, maxTouchPoints } as Navigator)).toBe(
      guide,
    );
  });
});
