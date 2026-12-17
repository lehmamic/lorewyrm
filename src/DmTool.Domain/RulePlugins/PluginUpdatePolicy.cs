namespace DmTool.Domain.RulePlugins;

public static class PluginUpdatePolicy
{
    public const int DefaultMajor = 1;

    public static RulePlugin? Resolve(IEnumerable<RulePlugin> installed, int pinnedMajor) =>
        installed
            .Where(plugin => plugin.Manifest.Version.MajorLine == pinnedMajor)
            .MaxBy(plugin => plugin.Manifest.Version);

    public static RulePlugin? PendingUpgrade(IEnumerable<RulePlugin> installed, int pinnedMajor) =>
        installed
            .Where(plugin => plugin.Manifest.Version.MajorLine > pinnedMajor)
            .MaxBy(plugin => plugin.Manifest.Version);

    public static int LatestMajor(IEnumerable<RulePlugin> installed) =>
        installed.Select(plugin => plugin.Manifest.Version.MajorLine).DefaultIfEmpty(DefaultMajor).Max();
}
