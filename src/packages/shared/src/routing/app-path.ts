export const AppPath = {
  Dashboard: '/' as AppPath,
  Campaigns: '/campaigns' as AppPath,
  Worlds: '/worlds' as AppPath,
  Settings: '/settings' as AppPath,
};
export type AppPath = '/' | '/campaigns' | '/worlds' | '/settings';

export function settingsPath(section: string): string {
  return `${AppPath.Settings}/${section}`;
}
