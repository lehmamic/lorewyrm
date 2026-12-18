using System.Text.Json;
using DmTool.Application.RulePlugins;

namespace DmTool.Server.GraphQL.RulePlugins;

[GraphQLName("RulePlugin")]
public sealed record RulePluginModel(
    [property: GraphQLType<NonNullType<IdType>>] string Id,
    string SystemId,
    string Version,
    string Api,
    IReadOnlyList<string> Languages,
    string License,
    string Manifest,
    string Script,
    string Pack)
{
    public static RulePluginModel From(RulePluginResponse plugin) =>
        new(
            plugin.Id,
            plugin.SystemId,
            plugin.Version,
            plugin.Api,
            plugin.Languages,
            plugin.License,
            plugin.Manifest,
            plugin.Script,
            plugin.Pack);

    [GraphQLDescription("The theme of the plugin as JSON, or null when it has none.")]
    public string? GetTheme()
    {
        using var document = JsonDocument.Parse(Pack);
        return document.RootElement.TryGetProperty("theme", out var theme) ? theme.GetRawText() : null;
    }
}
