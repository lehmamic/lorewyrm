using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Domain.RulePlugins;

public sealed class InstalledRuleSystems
{
    private readonly ILookup<RuleSystemId, RulePlugin> _plugins;

    public InstalledRuleSystems(IEnumerable<RulePlugin> installed)
    {
        _plugins = installed.ToLookup(plugin => plugin.Manifest.SystemId);
        All =
        [
            .. RuleSystemCatalog.All.Select(system => Describe(system.Id)),
            .. _plugins
                .Select(plugins => plugins.Key)
                .Where(id => RuleSystemCatalog.Find(id) is null && ReleaseOf(id) is not null)
                .OrderBy(id => id.Value, StringComparer.Ordinal)
                .Select(Describe),
        ];
    }

    public IReadOnlyList<RuleSystem> All { get; }

    public RuleSystem Get(RuleSystemId id) => ReleaseOf(id) is null ? RuleSystemCatalog.Get(id) : Describe(id);

    public RuleSystem Describe(RuleSystemId id)
    {
        var known = RuleSystemCatalog.Find(id);

        return new RuleSystem(
            id,
            NameIn(id, LocalizedText.Fallback),
            ReleaseOf(id) is null ? known?.Status ?? RuleSystemStatus.Planned : RuleSystemStatus.Active,
            known?.OfficialSettings ?? []);
    }

    public bool AcceptsContent(RuleSystemId id) => RuleSystemCatalog.Find(id) is not null || _plugins.Contains(id);

    public string NameIn(RuleSystemId id, string locale) =>
        ReleaseOf(id)?.Manifest.NameIn(locale)
        ?? RuleSystemCatalog.Find(id)?.Name
        ?? _plugins[id].MaxBy(plugin => plugin.Manifest.Version)?.Manifest.NameIn(locale)
        ?? id.Value;

    private RulePlugin? ReleaseOf(RuleSystemId id) => PluginUpdatePolicy.LatestRelease(_plugins[id]);
}
