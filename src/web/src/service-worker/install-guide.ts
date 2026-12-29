export const InstallGuide = {
  Ios: 'ios' as InstallGuide,
  MacSafari: 'mac-safari' as InstallGuide,
  Android: 'android' as InstallGuide,
  Chromium: 'chromium' as InstallGuide,
  Other: 'other' as InstallGuide,
};
export type InstallGuide = 'ios' | 'mac-safari' | 'android' | 'chromium' | 'other';

const chromium = /Chrome|Chromium|Edg\//;

export function installGuideFor({ userAgent, platform, maxTouchPoints }: Navigator): InstallGuide {
  const isMac = /^mac/i.test(platform);
  // An iPad in desktop mode also says MacIntel, but it has touch points
  if (/iPhone|iPad|iPod/.test(userAgent) || (isMac && maxTouchPoints > 0)) {
    return InstallGuide.Ios;
  }
  if (/Android/.test(userAgent)) {
    return InstallGuide.Android;
  }
  if (chromium.test(userAgent)) {
    return InstallGuide.Chromium;
  }
  return isMac && /Version\/.*Safari\//.test(userAgent) ? InstallGuide.MacSafari : InstallGuide.Other;
}
