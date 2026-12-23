import type { AppUpdater } from 'electron-updater';
import { GitHubProvider } from 'electron-updater/out/providers/GitHubProvider';
import { beforeEach, expect, it, vi } from 'vitest';

import { createUpdateEngine } from './update-engine';

const { updater } = vi.hoisted(() => ({
  updater: {
    currentVersion: '0.2.0',
    allowDowngrade: false,
    selected: null as string | null,
    get channel() {
      return this.selected;
    },
    set channel(value: string | null) {
      this.selected = value;
      this.allowDowngrade = true;
    },
  },
}));
vi.mock('electron', () => ({ autoUpdater: {} }));
vi.mock('electron-updater', () => ({ default: { autoUpdater: updater } }));

const releases = 'https://github.com/lehmamic/lorewyrm/releases';

function newestVersion(tags: string[]) {
  const entries = tags.map(
    (tag) => `<entry><title>${tag}</title><link href="${releases}/tag/${tag}"/><content>notes</content></entry>`,
  );
  const answers: Record<string, string> = {
    '/lehmamic/lorewyrm/releases.atom': `<feed>${entries.join('')}</feed>`,
    '/lehmamic/lorewyrm/releases/latest': JSON.stringify({ tag_name: tags.find((tag) => /^v[\d.]+$/.test(tag)) }),
    ...Object.fromEntries(
      tags
        .filter((tag) => tag.startsWith('v'))
        .map((tag) => [
          `/lehmamic/lorewyrm/releases/download/${tag}/latest-mac.yml`,
          `version: ${tag.slice(1)}\nfiles: []\n`,
        ]),
    ),
  };
  const request = ({ path }: { path?: string | null }) =>
    path && answers[path] ? Promise.resolve(answers[path]) : Promise.reject(new Error(`404 ${path ?? ''}`));
  const provider = new GitHubProvider(
    { provider: 'github', owner: 'lehmamic', repo: 'lorewyrm' },
    updater as unknown as AppUpdater,
    { isUseMultipleRangeRequest: false, platform: 'darwin', executor: { request } as never },
  );
  return provider.getLatestVersion().then(({ version }) => version);
}

beforeEach(() => {
  updater.selected = null;
});

it.each([
  [['plugin-api@1.11.0', 'v0.3.0', 'v0.2.0'], true, '0.3.0'],
  [['plugin-api%401.11.0', 'v0.3.0-beta.1', 'v0.2.0'], true, '0.3.0-beta.1'],
  [['plugin-api@1.11.0', 'v0.3.0-alpha.1', 'v0.2.0'], true, '0.3.0-alpha.1'],
  [['plugin-api@1.11.0', 'v0.3.0-beta.1', 'v0.2.0'], false, '0.2.0'],
])('finds in the tags %j with test versions %s the version %s', async (tags, allowsTestVersions, expected) => {
  createUpdateEngine().configure({ allowsTestVersions });

  await expect(newestVersion(tags)).resolves.toBe(expected);
  expect(updater.allowDowngrade).toBe(false);
});
