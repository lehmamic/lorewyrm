import { describe, expect, it } from 'vitest';

import { installedPlugins } from './installed-plugins';

const version = (systemId: string, number: string, isActive = false) => ({
  systemId,
  ruleSystemName: `${systemId} ${number}`,
  version: number,
  isActive,
});

describe('installedPlugins', () => {
  it('groups the versions of a system and keeps the order of the server', () => {
    const plugins = installedPlugins([
      version('chess', '1.0.0', true),
      version('dnd', '2.0.0-rc.1'),
      version('dnd', '1.1.0', true),
      version('dnd', '1.0.0'),
    ]);

    expect(plugins.map(({ systemId }) => systemId)).toEqual(['chess', 'dnd']);
    expect(plugins[1]!.versions.map((found) => found.version)).toEqual(['2.0.0-rc.1', '1.1.0', '1.0.0']);
    expect(plugins[1]).toMatchObject({ name: 'dnd 1.1.0', isActive: true, current: { version: '1.1.0' } });
  });

  it('takes the newest version when none applies to the system', () => {
    const [plugin] = installedPlugins([version('dnd', '2.0.0-rc.2'), version('dnd', '2.0.0-rc.1')]);

    expect(plugin).toMatchObject({ isActive: false, current: { version: '2.0.0-rc.2' } });
  });

  it('knows no plugin without a version', () => {
    expect(installedPlugins([])).toEqual([]);
  });
});
