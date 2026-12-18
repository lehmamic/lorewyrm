using DmTool.Application.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("LootItem")]
[GraphQLDescription("A loot item: exactly one of entryId (compendium) and text.")]
public sealed record LootItemModel(string? EntryId, string? Text)
{
    public static LootItemModel From(LootItemResponse item) => new(item.EntryId, item.Text);
}
