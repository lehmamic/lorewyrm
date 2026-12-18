using DmTool.Application.Characters;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("LockedOption")]
[GraphQLDescription("Something a character uses that is not available to it. While there is one, its values are not calculated again.")]
public sealed record LockedOptionModel(
    string EntryId,
    string Name,
    string? Type,
    [property: GraphQLDescription("The names of the books that contain it.")]
    IReadOnlyList<string> Books,
    [property: GraphQLDescription("Whether it was chosen. Then it can be replaced, and the character does not advance before.")]
    bool IsChosen,
    [property: GraphQLDescription("Whether it is carried in the inventory. The character does not advance before it is removed or open again.")]
    bool IsItem)
{
    public static LockedOptionModel From(LockedOptionResponse option) =>
        new(option.Id, option.Name, option.Type, option.Books, option.IsChosen, option.IsItem);
}
