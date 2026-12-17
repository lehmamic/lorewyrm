using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("UnmetPrerequisite")]
public sealed record UnmetPrerequisiteModel(string Description, string Condition)
{
    public static UnmetPrerequisiteModel From(UnmetPrerequisiteResponse unmet) => new(unmet.Description, unmet.Condition);
}
