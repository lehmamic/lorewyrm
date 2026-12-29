type PluginVersion = { readonly systemId: string; readonly ruleSystemName: string; readonly isActive: boolean };

export type InstalledPlugin<TVersion extends PluginVersion> = {
  systemId: string;
  name: string;
  versions: readonly [TVersion, ...TVersion[]];
  current: TVersion;
  isActive: boolean;
};

export function installedPlugins<TVersion extends PluginVersion>(
  versions: readonly TVersion[],
): InstalledPlugin<TVersion>[] {
  const bySystem = new Map<string, [TVersion, ...TVersion[]]>();

  for (const version of versions) {
    const known = bySystem.get(version.systemId);

    if (known) {
      known.push(version);
    } else {
      bySystem.set(version.systemId, [version]);
    }
  }

  return [...bySystem.values()].map((found) => {
    const current = found.find(({ isActive }) => isActive) ?? found[0];

    return {
      systemId: current.systemId,
      name: current.ruleSystemName,
      versions: found,
      current,
      isActive: current.isActive,
    };
  });
}
