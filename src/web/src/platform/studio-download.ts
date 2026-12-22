const macDownloadUrl = 'https://github.com/lehmamic/lorewyrm/releases/latest/download/Lorewyrm-Studio-mac.dmg';

export function studioDownloadUrlFor({ platform, maxTouchPoints }: Navigator): string | null {
  // An iPad in desktop mode also says MacIntel, but it has touch points
  return /^mac/i.test(platform) && maxTouchPoints === 0 ? macDownloadUrl : null;
}
