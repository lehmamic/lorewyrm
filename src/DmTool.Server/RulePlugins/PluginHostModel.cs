using System.Text.Json.Serialization;
using DmTool.Application.RulePlugins;

namespace DmTool.Server.RulePlugins;

internal sealed record PluginHostModel(
    IReadOnlyList<string> ApiVersions,
    string BuildId,
    IReadOnlyList<PluginHostPluginResponse> Plugins,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<PluginHostPackResponse>? Packs);
