using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RulePlugins;

public static class HostApiVersions
{
    public static IReadOnlyList<ApiVersion> Supported { get; } = [ApiVersion.From("1.11")];

    public static PluginCompatibility Compatibility { get; } = new(Supported);
}
