export function isApplePlatform(): boolean {
  return /mac|iphone|ipad/i.test(navigator.platform);
}
