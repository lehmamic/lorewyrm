using DmTool.Application.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Statblocks;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("NpcStatblock")]
[GraphQLDescription("The stat block of an NPC: exactly one of entryId (compendium), statblockId (own stat block) and characterId (character sheet).")]
public sealed record NpcStatblockModel(string? EntryId, [property: ID("Statblock")] StatblockId? StatblockId, [property: ID("Character")] CharacterId? CharacterId = null)
{
    public static NpcStatblockModel From(NpcStatblockResponse statblock) =>
        new(
            statblock.EntryId,
            statblock.StatblockId is { } id ? Domain.Statblocks.StatblockId.From(id) : null,
            statblock.CharacterId is { } character ? Domain.Characters.CharacterId.From(character) : null);
}
