using DmTool.Application.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("NpcDetails")]
public sealed record NpcDetailsModel(
    string? Appearance,
    string? Background,
    [property: GraphQLDescription("Null for everyone but game masters.")] string? Motivation,
    [property: GraphQLDescription("Null for everyone but game masters.")] string? Relationships,
    [property: GraphQLDescription("Null for everyone but game masters.")] string? Rumours,
    [property: GraphQLDescription("Null for everyone but game masters.")] string? Secret,
    [property: GraphQLDescription("Null for everyone but game masters.")] NpcStatblockModel? Statblock,
    [property: GraphQLDescription("Null for everyone but game masters.")] IReadOnlyList<LootItemModel>? Loot,
    [property: GraphQLDescription("Null for everyone but game masters.")] NpcVitalsModel? Vitals)
{
    public static NpcDetailsModel From(NpcDetailsResponse npc) =>
        new(
            npc.Appearance,
            npc.Background,
            npc.Motivation,
            npc.Relationships,
            npc.Rumours,
            npc.Secret,
            npc.Statblock is { } statblock ? NpcStatblockModel.From(statblock) : null,
            npc.Loot?.Select(LootItemModel.From).ToList(),
            npc.Vitals is { } vitals ? NpcVitalsModel.From(vitals) : null);
}
