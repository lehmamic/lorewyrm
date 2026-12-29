using DmTool.Application.Links;

namespace DmTool.Server.GraphQL.Links;

[GraphQLName("LinkText")]
[GraphQLDescription("What an entry is called in one language.")]
public sealed record LinkTextModel(string Language, string Name, IReadOnlyList<string> Aliases)
{
    public static LinkTextModel From(LinkTextResponse text) => new(text.Language, text.Name, text.Aliases);
}
