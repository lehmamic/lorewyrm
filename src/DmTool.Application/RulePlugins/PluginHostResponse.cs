namespace DmTool.Application.RulePlugins;

public sealed record PluginHostResponse(
    IReadOnlyList<string> ApiVersions,
    IReadOnlyList<PluginHostPluginResponse> Plugins,
    IReadOnlyList<PluginHostPackResponse>? Packs);
