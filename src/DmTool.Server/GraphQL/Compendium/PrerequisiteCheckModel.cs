using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("PrerequisiteCheck")]
public sealed record PrerequisiteCheckModel(string EntryId, bool Found, bool Met, IReadOnlyList<UnmetPrerequisiteModel> Unmet)
{
    public static PrerequisiteCheckModel From(PrerequisiteCheckResponse check) =>
        new(check.EntryId, check.Found, check.Met, [.. check.Unmet.Select(UnmetPrerequisiteModel.From)]);
}
