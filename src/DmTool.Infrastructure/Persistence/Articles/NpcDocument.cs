using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed record NpcDocument(
    string? Appearance,
    string? Background,
    string? Motivation,
    string? Relationships,
    string? Rumours,
    string? Secret,
    string? StatblockEntryId,
    StatblockId? StatblockId,
    IReadOnlyList<LootItemDocument> Loot,
    CharacterId? StatblockCharacterId = null,
    IReadOnlyList<NpcStatblockPickDocument>? StatblockChoices = null)
{
    public static NpcDocument From(NpcDetails npc) =>
        new(
            npc.Appearance,
            npc.Background,
            npc.Motivation?.Value,
            npc.Relationships?.Value,
            npc.Rumours?.Value,
            npc.Secret?.Value,
            npc.Statblock?.Value.EntryId?.Value,
            npc.Statblock?.Value.StatblockId,
            [.. npc.Loot.Value.Select(LootItemDocument.From)],
            npc.Statblock?.Value.CharacterId,
            npc.Statblock?.Value.Choices.Select(NpcStatblockPickDocument.From).ToList());

    public NpcDetails ToNpcDetails() =>
        new(
            Appearance,
            Background,
            Motivation,
            Relationships,
            Rumours,
            Secret,
            StatblockEntryId is { } entryId
                ? NpcStatblock.OfEntry(
                    CompendiumEntryId.From(entryId), [.. (StatblockChoices ?? []).Select(choice => choice.ToPick())])
            : StatblockId is { } statblockId ? NpcStatblock.OfStatblock(statblockId)
            : StatblockCharacterId is { } characterId ? NpcStatblock.OfCharacter(characterId)
            : null,
            [.. (Loot ?? []).Select(item => item.ToLootItem())]);
}
