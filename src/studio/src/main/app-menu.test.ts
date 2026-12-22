import { describe, expect, it } from 'vitest';

import { appMenuTemplate } from './app-menu';

const rolesOf = (platform: NodeJS.Platform) =>
  appMenuTemplate(platform).flatMap(({ role, submenu }) => [
    role,
    ...(Array.isArray(submenu) ? submenu.map((item) => item.role) : []),
  ]);

describe('appMenuTemplate', () => {
  it.each(['darwin', 'win32'] as const)('leaves the shortcut of the reload to the app on %s', (platform) => {
    const roles = rolesOf(platform);

    expect(roles).not.toContain('reload');
    expect(roles).not.toContain('viewMenu');
    expect(roles).toEqual(expect.arrayContaining(['forceReload', 'toggleDevTools', 'editMenu', 'windowMenu']));
  });

  it('has the app menu only on macOS', () => {
    expect(rolesOf('darwin')).toContain('appMenu');
    expect(rolesOf('win32')).not.toContain('appMenu');
  });
});
