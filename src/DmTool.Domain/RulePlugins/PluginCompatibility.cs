namespace DmTool.Domain.RulePlugins;

public sealed class PluginCompatibility(IReadOnlyList<ApiVersion> supported)
{
    public IReadOnlyList<ApiVersion> Supported { get; } = supported;

    public bool IsSupported(ApiVersion api) =>
        Supported.Any(host => host.Major == api.Major && api.Minor <= host.Minor);
}
