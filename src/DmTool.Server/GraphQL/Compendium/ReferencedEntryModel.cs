using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("ReferencedEntry")]
public sealed record ReferencedEntryModel(string EntryId, string Name)
{
    public static ReferencedEntryModel? From(ReferencedEntryResponse? entry) =>
        entry is null ? null : new ReferencedEntryModel(entry.Id, entry.Name);
}
