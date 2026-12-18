using DmTool.Application.Articles;
using DmTool.Domain.Statblocks;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("NpcStatblock")]
[GraphQLDescription("The stat block of an NPC: exactly one of entryId (compendium) and statblockId (own stat block).")]
public sealed record NpcStatblockModel(string? EntryId, [property: ID("Statblock")] StatblockId? StatblockId)
{
    public static NpcStatblockModel From(NpcStatblockResponse statblock) =>
        new(statblock.EntryId, statblock.StatblockId is { } id ? Domain.Statblocks.StatblockId.From(id) : null);
}
