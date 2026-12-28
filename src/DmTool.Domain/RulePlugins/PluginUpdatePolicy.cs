namespace DmTool.Domain.RulePlugins;

public sealed record PluginUpdatePolicy(bool PreferPrereleases)
{
    public const int DefaultMajor = 1;

    public bool Accepts(PluginVersion version) => PreferPrereleases || !version.IsPrerelease;

    public RulePlugin? Resolve(IEnumerable<RulePlugin> installed, int pinnedMajor, PluginCompatibility? client = null) =>
        Candidates(installed)
            .Where(plugin => plugin.Manifest.Version.MajorLine == pinnedMajor)
            .Where(plugin => client is null || client.IsSupported(plugin.Manifest.Api))
            .MaxBy(plugin => plugin.Manifest.Version);

    public RulePlugin? PendingUpgrade(IEnumerable<RulePlugin> installed, int pinnedMajor) =>
        Candidates(installed)
            .Where(plugin => plugin.Manifest.Version.MajorLine > pinnedMajor)
            .MaxBy(plugin => plugin.Manifest.Version);

    public int PlayableMajor(IReadOnlyCollection<RulePlugin> installed, int pinnedMajor) =>
        Resolve(installed, pinnedMajor) is null && PendingUpgrade(installed, pinnedMajor) is { } upgrade
            ? upgrade.Manifest.Version.MajorLine
            : pinnedMajor;

    public int LatestMajor(IEnumerable<RulePlugin> installed) =>
        Candidates(installed).Select(plugin => plugin.Manifest.Version.MajorLine).DefaultIfEmpty(DefaultMajor).Max();

    public RulePlugin? Latest(IEnumerable<RulePlugin> installed) =>
        Candidates(installed).MaxBy(plugin => plugin.Manifest.Version);

    public PluginVersion? HigherThan(PluginVersion version, IEnumerable<RulePlugin> installed) =>
        Latest(installed)?.Manifest.Version is { } latest && latest > version ? latest : null;

    public bool BringsCompendium(PluginVersion version, IEnumerable<RulePlugin> installed) =>
        Accepts(version) && HigherThan(version, installed) is null;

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

    private IEnumerable<RulePlugin> Candidates(IEnumerable<RulePlugin> installed) =>
        installed.Where(plugin => Accepts(plugin.Manifest.Version));
}
