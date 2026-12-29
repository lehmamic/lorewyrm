using DmTool.Application.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("LootItem")]
[GraphQLDescription("A loot item: exactly one of entryId (compendium) and text.")]
public sealed record LootItemModel(
    string? EntryId,
    string? Text,
    [property: GraphQLDescription("How many of an encounter row have it. Null is each of them.")] int? Carriers,
    [property: GraphQLDescription("How many of the entry each carrier has. A text says its amount itself and has 1.")] int Count)
{
    public static LootItemModel From(LootItemResponse item) => new(item.EntryId, item.Text, item.Carriers, item.Count);
}
