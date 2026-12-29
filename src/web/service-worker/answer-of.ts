export const Answer = {
  Shell: 'shell' as Answer,
  File: 'file' as Answer,
  Network: 'network' as Answer,
};
export type Answer = 'shell' | 'file' | 'network';

// An allow list, so that a new route of the server is never answered from the cache by accident
export const appPages: readonly string[] = [
  '',
  'campaigns',
  'characters',
  'worlds',
  'invitations',
  'compendium',
  'admin',
  'settings',
];

const uploadPaths = ['/admin/packages', '/admin/content-packs'];

export type AnsweredRequest = { method: string; mode: string; url: string };

export function answerOf({ method, mode, url }: AnsweredRequest, origin: string, files: ReadonlySet<string>): Answer {
  const { origin: target, pathname } = new URL(url);
  if (method !== 'GET' || target !== origin) {
    return Answer.Network;
  }
  if (mode === 'navigate') {
    const isUpload = uploadPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
    if (isUpload) {
      return Answer.Network;
    }
    if (appPages.includes(pathname.split('/')[1] ?? '')) {
      return Answer.Shell;
    }
  }
  // A tab that still runs an older version asks for assets that only an older cache has
  const isAsset = mode !== 'navigate' && pathname.startsWith('/assets/');
  return isAsset || files.has(pathname) ? Answer.File : Answer.Network;
}
