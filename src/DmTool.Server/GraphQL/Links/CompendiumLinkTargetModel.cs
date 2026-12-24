using DmTool.Application.Links;

namespace DmTool.Server.GraphQL.Links;

[GraphQLName("CompendiumLinkTarget")]
public sealed record CompendiumLinkTargetModel(
    string EntryId,
    string Type,
    string Name,
    [property: GraphQLDescription("The former ids of this entry that still lead to it.")] IReadOnlyList<string> ReplacedIds)
{
    public static CompendiumLinkTargetModel From(CompendiumLinkTargetResponse target) =>
        new(target.EntryId, target.Type, target.Name, target.ReplacedIds);
}
