using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Statblocks;

public sealed class StatblockBases(IStatblockRepository statblocks, StatblockResolver resolver)
{
    internal async Task ChangeAsync(
        Statblock statblock,
        Campaign campaign,
        StatblockRuleSet rules,
        (string? EntryId, StatblockId? StatblockId) @base,
        CancellationToken cancellationToken)
    {
        if (@base is { EntryId: not null, StatblockId: not null })
        {
            throw new InvalidInputException("A stat block is based either on a compendium entry or on another stat block.");
        }

        if (@base.EntryId == statblock.Base?.EntryId?.Value && @base.StatblockId == statblock.Base?.StatblockId)
        {
            return;
        }

        if (@base.EntryId is { } entryId)
        {
            var entry = await resolver.LoadEntryAsync(campaign, rules, entryId, cancellationToken);
            statblock.BaseOn(entry.Id, await statblocks.IsUsedAsBaseAsync(statblock, cancellationToken));
        }
        else if (@base.StatblockId is { } statblockId)
        {
            var other = (await statblocks.FindLiveInAsync(campaign, [statblockId], cancellationToken)).SingleOrDefault()
                ?? throw new ReferenceNotFoundException("The base stat block does not exist in this campaign.");
            statblock.BaseOn(other, await statblocks.IsUsedAsBaseAsync(statblock, cancellationToken));
        }
        else
        {
            statblock.RemoveBase();
        }
    }
}
