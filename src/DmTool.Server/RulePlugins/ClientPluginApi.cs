using DmTool.Domain.RulePlugins;

namespace DmTool.Server.RulePlugins;

internal sealed class ClientPluginApi(IHttpContextAccessor accessor)
{
    public const string HeaderName = "X-Plugin-Api";

    public PluginCompatibility? Compatibility => Parse(accessor.HttpContext?.Request.Headers[HeaderName].ToString());

    internal static PluginCompatibility? Parse(string? header)
    {
        var versions = new List<ApiVersion>();
        foreach (var item in (header ?? string.Empty).Split(',', StringSplitOptions.TrimEntries))
        {
            if (ApiVersion.TryFrom(item, out var version))
            {
                versions.Add(version);
            }
        }

        return versions.Count == 0 ? null : new PluginCompatibility(versions);
    }
}
