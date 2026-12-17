using DmTool.Application.RulePlugins;

namespace DmTool.Server.GraphQL.RulePlugins;

[GraphQLName("RuleSystemUpgrade")]
public sealed record RuleSystemUpgradeModel(string? FromVersion, string ToVersion)
{
    public static RuleSystemUpgradeModel From(RuleSystemUpgradeResponse upgrade) => new(upgrade.FromVersion, upgrade.ToVersion);
}
