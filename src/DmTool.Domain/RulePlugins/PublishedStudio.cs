namespace DmTool.Domain.RulePlugins;

public sealed record PublishedStudio(string Version, IReadOnlyList<ApiVersion> PluginApis)
{
    private static readonly IReadOnlyDictionary<string, ApiVersion> BeforeTheFile = new Dictionary<string, ApiVersion>
    {
        ["0.10.0"] = ApiVersion.From("1.48"),
        ["0.11.0"] = ApiVersion.From("1.48"),
    };

    public PluginCompatibility? Compatibility => PluginApis.Count == 0 ? null : new PluginCompatibility(PluginApis);

    public static PublishedStudio WithoutFile(string version) =>
        new(version, BeforeTheFile.TryGetValue(version, out var api) ? [api] : []);
}
