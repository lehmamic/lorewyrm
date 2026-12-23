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

    public int LatestMajor(IEnumerable<RulePlugin> installed) =>
        Candidates(installed).Select(plugin => plugin.Manifest.Version.MajorLine).DefaultIfEmpty(DefaultMajor).Max();

    public RulePlugin? Latest(IEnumerable<RulePlugin> installed) =>
        Candidates(installed).MaxBy(plugin => plugin.Manifest.Version);

    private IEnumerable<RulePlugin> Candidates(IEnumerable<RulePlugin> installed) =>
        installed.Where(plugin => Accepts(plugin.Manifest.Version));
}
