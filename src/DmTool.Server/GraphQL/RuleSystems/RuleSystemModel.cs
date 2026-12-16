using DmTool.Application.RuleSystems;
using DmTool.Domain.RuleSystems;

namespace DmTool.Server.GraphQL.RuleSystems;

[GraphQLName("RuleSystem")]
public sealed record RuleSystemModel(
    [property: GraphQLType<NonNullType<IdType>>] string Id,
    string Name,
    RuleSystemStatus Status,
    IReadOnlyList<string> OfficialSettings)
{
    public static RuleSystemModel From(RuleSystemResponse system) =>
        new(system.Id, system.Name, system.Status, system.OfficialSettings);
}
