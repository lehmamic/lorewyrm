namespace DmTool.Infrastructure.RuleEngine;

internal sealed class RulePluginOptions
{
    public const string Section = "RulePlugins";
    public const string DefaultBundlePath = "rule-plugins";

    public string BundlePath { get; init; } = DefaultBundlePath;

    public bool PreferPrereleases { get; init; }

    public string ResolvedBundlePath =>
        Path.IsPathRooted(BundlePath) ? BundlePath : Path.Combine(AppContext.BaseDirectory, BundlePath);
}
