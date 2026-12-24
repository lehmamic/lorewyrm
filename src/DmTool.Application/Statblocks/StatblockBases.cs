using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Statblocks;

public sealed class StatblockBases(
    IStatblockRepository statblocks, StatblockResolver resolver, EntryReplacementCatalog replacements)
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

        if (@base.EntryId is { } sent && statblock.Base?.EntryId is { } current)
        {
            var renamed = await replacements.LoadAsync(campaign.RuleSystemId, plugin: null, cancellationToken);
            var target = renamed.Resolve(current);
            if (renamed.InId(sent) == target.Value)
            {
                if (target != current)
                {
                    statblock.BaseOn(target, isUsedAsBase: false);
                }

                return;
            }
        }
        else if (@base.EntryId == statblock.Base?.EntryId?.Value && @base.StatblockId == statblock.Base?.StatblockId)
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
