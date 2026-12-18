using DmTool.Application.Encounters;
using DmTool.Domain.Articles;
using DmTool.Domain.Encounters;
using DmTool.Domain.Statblocks;
using DmTool.Server.GraphQL.Articles;

namespace DmTool.Server.GraphQL.Encounters;

[GraphQLName("Combatant")]
[GraphQLDescription("A row of an encounter: exactly one of entryId (compendium), statblockId and npcId.")]
public sealed record CombatantModel(
    [property: ID("Combatant")] CombatantId Id,
    string Name,
    string? EntryId,
    [property: ID("Statblock")] StatblockId? StatblockId,
    [property: ID("Article")] ArticleId? NpcId,
    CombatantSide Side,
    int Quantity,
    IReadOnlyList<LootItemModel> Loot)
{
    public static CombatantModel From(CombatantResponse combatant) =>
        new(
            CombatantId.From(combatant.Id),
            combatant.Name,
            combatant.EntryId,
            combatant.StatblockId is { } statblockId ? Domain.Statblocks.StatblockId.From(statblockId) : null,
            combatant.NpcId is { } npcId ? ArticleId.From(npcId) : null,
            combatant.Side,
            combatant.Quantity,
            [.. combatant.Loot.Select(LootItemModel.From)]);
}
