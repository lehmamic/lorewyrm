using DmTool.Application.Links;

namespace DmTool.Server.GraphQL.Links;

[GraphQLName("CompendiumLinkTarget")]
public sealed record CompendiumLinkTargetModel(string EntryId, string Type, string Name)
{
    public static CompendiumLinkTargetModel From(CompendiumLinkTargetResponse target) =>
        new(target.EntryId, target.Type, target.Name);
}
