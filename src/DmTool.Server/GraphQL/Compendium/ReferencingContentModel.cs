using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("ReferencingContent")]
public sealed record ReferencingContentModel(ReferencingContentKind Kind, string TargetId, string Name)
{
    public static ReferencingContentModel From(ReferencingContentResponse content) =>
        new(content.Kind, content.TargetId, content.Name);
}
