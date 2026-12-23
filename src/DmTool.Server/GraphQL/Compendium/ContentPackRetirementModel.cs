using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("ContentPackRetirement")]
public sealed record ContentPackRetirementModel(
    [property: GraphQLDescription("Entries that no other active layer has, so they disappear from the compendium.")]
    int EntryCount,
    [property: GraphQLDescription("Book chapters with sections that no other active pack has.")]
    int ChapterCount)
{
    public static ContentPackRetirementModel From(ContentPackRetirementResponse retirement) =>
        new(retirement.EntryCount, retirement.ChapterCount);
}
