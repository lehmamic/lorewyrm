using System.Text.Json;

namespace DmTool.Application.RulePlugins;

public sealed record RuleResultResponse(string PluginId, string Version, JsonElement Result);
