namespace DmTool.Domain.RulePlugins;

public static class PluginUpdatePolicy
{
    public const int DefaultMajor = 1;

    public static RulePlugin? Resolve(
        IEnumerable<RulePlugin> installed, int pinnedMajor, PluginCompatibility? client = null) =>
        Releases(installed)
            .Where(plugin => plugin.Manifest.Version.MajorLine == pinnedMajor)
            .Where(plugin => client is null || client.IsSupported(plugin.Manifest.Api))
            .MaxBy(plugin => plugin.Manifest.Version);

    public static RulePlugin? PendingUpgrade(IEnumerable<RulePlugin> installed, int pinnedMajor) =>
        Releases(installed)
            .Where(plugin => plugin.Manifest.Version.MajorLine > pinnedMajor)
            .MaxBy(plugin => plugin.Manifest.Version);

    public static int LatestMajor(IEnumerable<RulePlugin> installed) =>
        Releases(installed).Select(plugin => plugin.Manifest.Version.MajorLine).DefaultIfEmpty(DefaultMajor).Max();

    public static RulePlugin? LatestRelease(IEnumerable<RulePlugin> installed) =>
        Releases(installed).MaxBy(plugin => plugin.Manifest.Version);

    private static IEnumerable<RulePlugin> Releases(IEnumerable<RulePlugin> installed) =>
        installed.Where(plugin => !plugin.Manifest.Version.IsPrerelease);
}
