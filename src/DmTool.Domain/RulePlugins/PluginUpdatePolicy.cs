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

    public static IReadOnlyList<RulePluginReplacement> Superseded(IReadOnlyCollection<RulePlugin> installed, RulePlugin by) =>
    [
        .. installed
            .Where(plugin => IsNewerInTheSameMajorLine(by, plugin))
            .Where(plugin => plugin.Manifest.Version.IsPrerelease || !by.Manifest.Version.IsPrerelease)
            .Select(plugin => (Plugin: plugin, By: installed
                .Where(newer => Supersedes(newer, plugin))
                .MaxBy(newer => newer.Manifest.Version)))
            .Where(replacement => replacement.By is not null)
            .Select(replacement => new RulePluginReplacement(replacement.Plugin, replacement.By!)),
    ];

    private static bool Supersedes(RulePlugin newer, RulePlugin older) =>
        IsNewerInTheSameMajorLine(newer, older)
        && (older.Manifest.Version.IsPrerelease || !newer.Manifest.Version.IsPrerelease)
        && newer.Manifest.Api.Major == older.Manifest.Api.Major
        && newer.Manifest.Api.Minor <= older.Manifest.Api.Minor;

    private static bool IsNewerInTheSameMajorLine(RulePlugin newer, RulePlugin older) =>
        newer.Manifest.SystemId == older.Manifest.SystemId
        && newer.Manifest.Version.MajorLine == older.Manifest.Version.MajorLine
        && newer.Manifest.Version > older.Manifest.Version;

    private static IEnumerable<RulePlugin> Releases(IEnumerable<RulePlugin> installed) =>
        installed.Where(plugin => !plugin.Manifest.Version.IsPrerelease);
}
