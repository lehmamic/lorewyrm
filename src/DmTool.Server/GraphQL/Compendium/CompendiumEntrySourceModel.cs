using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("CompendiumEntrySource")]
public sealed record CompendiumEntrySourceModel(string Source, string Kind, int? Page)
{
    public static CompendiumEntrySourceModel From(CompendiumEntrySourceResponse source) => new(source.Source, source.Kind, source.Page);
}
