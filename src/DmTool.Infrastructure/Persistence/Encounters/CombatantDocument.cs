using DmTool.Domain.Articles;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Statblocks;
using DmTool.Infrastructure.Persistence.Articles;

namespace DmTool.Infrastructure.Persistence.Encounters;

internal sealed record CombatantDocument(
    CombatantId Id,
    string Name,
    string? EntryId,
    StatblockId? StatblockId,
    ArticleId? NpcId,
    CombatantSide Side,
    int Quantity,
    IReadOnlyList<LootItemDocument> Loot)
{
    public static CombatantDocument From(Combatant combatant) =>
        new(
            combatant.Id,
            combatant.Name,
            combatant.Source.EntryId?.Value,
            combatant.Source.StatblockId,
            combatant.Source.NpcId,
            combatant.Side,
            combatant.Quantity,
            [.. combatant.Loot.Select(loot => LootItemDocument.From(loot.Item) with { Carriers = loot.Carriers })]);

    public Combatant ToCombatant() =>
        new(
            Id,
            Name,
            EntryId is { } entryId ? CombatantSource.OfEntry(CompendiumEntryId.From(entryId))
            : StatblockId is { } statblockId ? CombatantSource.OfStatblock(statblockId)
            : CombatantSource.OfNpc(NpcId!.Value),
            Side,
            Quantity,
            [.. (Loot ?? []).Select(item => new CombatantLoot(item.ToLootItem(), item.Carriers))]);
}
