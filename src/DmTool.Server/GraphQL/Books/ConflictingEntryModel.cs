using DmTool.Application.Books;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("ConflictingEntry")]
public sealed record ConflictingEntryModel([property: GraphQLType<NonNullType<IdType>>] string EntryId, string Name)
{
    public static ConflictingEntryModel From(ConflictingEntryResponse entry) => new(entry.EntryId, entry.Name);
}
