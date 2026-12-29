using DmTool.Application.Cleanup;
using DmTool.Application.Cleanup.Queries.ListRulePluginVersions;
using NodaTime;

namespace DmTool.Server.GraphQL.Cleanup;

[GraphQLName("RulePluginVersion")]
public sealed record RulePluginVersionModel(
    string PluginId,
    string RuleSystemName,
    string Version,
    Instant InstalledAt,
    [property: GraphQLDescription("The campaigns on the major of this version, also the deleted ones.")] int Campaigns,
    [property: GraphQLDescription("Why the version cannot be deleted, NONE when it can.")] PluginVersionUse Use)
{
    public static RulePluginVersionModel From(RulePluginVersionResponse version) =>
        new(version.Id, version.RuleSystemName, version.Version, version.InstalledAt, version.Campaigns, version.Use);
}
