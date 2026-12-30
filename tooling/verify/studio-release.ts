import { studioPluginApisFile } from '../studio-plugin-apis.ts';

// Stands in for the newest release on GitHub: a Studio that runs migrating-former and not the version after it.
export const publishedStudio = { version: '0.10.0', pluginApis: ['1.11'] };
export const studioReleasePath = '/verify/studio-release';
const filePath = `${studioReleasePath}/${studioPluginApisFile}`;

export function answerStudioRelease(pathname: string, origin: string): object | null {
  switch (pathname) {
    case studioReleasePath:
      return {
        tag_name: `v${publishedStudio.version}`,
        assets: [{ name: studioPluginApisFile, browser_download_url: `${origin}${filePath}` }],
      };
    case filePath:
      return { pluginApis: publishedStudio.pluginApis };
    default:
      return null;
  }
}
