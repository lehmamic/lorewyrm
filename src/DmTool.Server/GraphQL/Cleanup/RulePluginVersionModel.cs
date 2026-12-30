using DmTool.Application.Cleanup;
using DmTool.Application.Cleanup.Queries.ListRulePluginVersions;
using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Server.GraphQL.Cleanup;

[GraphQLName("RulePluginVersion")]
public sealed record RulePluginVersionModel(
    string PluginId,
    string SystemId,
    string RuleSystemName,
    string Version,
    [property: GraphQLDescription("The version of the plugin API it is built for.")] string Api,
    IReadOnlyList<string> Languages,
    [property: GraphQLDescription("An SPDX id or 'proprietary'.")] string License,
    [property: GraphQLDescription(
        "The version that applies to the system, the newest one that is no prerelease unless the server prefers those")]
    bool IsActive,
    Instant InstalledAt,
    [property: GraphQLDescription("The campaigns on the major of this version, also the deleted ones. 0 when a higher version replaced it.")] int Campaigns,
    [property: GraphQLDescription("Why the version cannot be deleted, NONE when it can.")] PluginVersionUse Use,
    [property: GraphQLDescription(
        "Why a version that a higher one of the same major replaced is still installed, null for all others.")]
    SupersededPluginState? Superseded,
    [property: GraphQLDescription("The version of the Studio that still needs this replaced version, null for all others.")]
    string? KeptForStudio)
{
    public static RulePluginVersionModel From(RulePluginVersionResponse version) =>
        new(
            version.Id,
            version.SystemId,
            version.RuleSystemName,
            version.Version,
            version.Api,
            version.Languages,
            version.License,
            version.IsActive,
            version.InstalledAt,
            version.Campaigns,
            version.Use,
            version.Superseded,
            version.KeptForStudio);
}
