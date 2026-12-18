using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Application.Statblocks;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Articles;

public sealed class NpcReferences(
    IStatblockRepository statblocks,
    StatblockRules rules,
    StatblockResolver resolver,
    LootReferences loot)
{
    internal async Task<NpcDetails> ResolveAsync(
        Campaign campaign, NpcDetails? current, NpcDetailsData data, CancellationToken cancellationToken) =>
        new(
            data.Appearance,
            data.Background,
            data.Motivation,
            data.Relationships,
            data.Rumours,
            data.Secret,
            await ResolveStatblockAsync(campaign, current?.Statblock?.Value, data.Statblock, cancellationToken),
            await loot.ResolveAsync(
                campaign, current?.Loot.Value ?? [], data.Loot ?? [], (NpcDetails.LootMaxCount, "An NPC"), cancellationToken));

    private async Task<NpcStatblock?> ResolveStatblockAsync(
        Campaign campaign, NpcStatblock? current, NpcStatblockData? sent, CancellationToken cancellationToken)
    {
        switch (sent)
        {
            case null:
                return null;

            case { EntryId: { } entryId, StatblockId: null }:
                if (current?.EntryId?.Value == entryId)
                {
                    return current;
                }

                var ruleSet = await rules.RequireAsync(campaign, cancellationToken);
                return NpcStatblock.OfEntry((await resolver.LoadEntryAsync(campaign, ruleSet, entryId, cancellationToken)).Id);

            case { EntryId: null, StatblockId: { } statblockId }:
                return current?.StatblockId == statblockId
                       || (await statblocks.FindLiveInAsync(campaign, [statblockId], cancellationToken)).Count > 0
                    ? NpcStatblock.OfStatblock(statblockId)
                    : throw new ReferenceNotFoundException("The stat block does not exist in this campaign.");

            default:
                throw new InvalidInputException(
                    "An NPC has either a compendium entry or an own stat block of the campaign as its stat block.");
        }
    }
}
