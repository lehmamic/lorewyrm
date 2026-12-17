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
}
