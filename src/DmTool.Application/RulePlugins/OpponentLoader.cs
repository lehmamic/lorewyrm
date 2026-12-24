using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.Statblocks;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.RulePlugins;

public sealed class OpponentLoader(
    CompendiumEntryLookup lookup,
    ICompendiumSourceAccess sourceAccess,
    IStatblockRepository statblocks,
    StatblockRules statblockRules,
    StatblockResolver statblockResolver)
{
    internal async Task<OpponentEntries> LoadEntriesAsync(
        Campaign campaign, IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return new OpponentEntries(new Dictionary<CompendiumEntryId, EntryReading>(), [], [], []);
        }

        var found = await lookup.FindAsync(ids, cancellationToken);
        var own = found.Where(entry => entry.Value.SystemId == campaign.RuleSystemId).ToArray();
        var access = await sourceAccess.GetForAsync(campaign, SourceScope.Campaign, cancellationToken);

        var read = own.Select(entry => (Requested: entry.Key, Reading: entry.Value.Read(access))).ToArray();

        return new OpponentEntries(
            read.Where(entry => !entry.Reading.Restricted).ToDictionary(entry => entry.Requested, entry => entry.Reading),
            [.. ids.Except(found.Keys)],
            [.. found.Keys.Except(own.Select(entry => entry.Key))],
            [.. read.Where(entry => entry.Reading.Restricted).Select(entry => entry.Requested)]);
    }

    internal async Task<OpponentStatblocks> LoadStatblocksAsync(
        Campaign campaign, IReadOnlyCollection<StatblockId> ids, string locale, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return new OpponentStatblocks(new Dictionary<StatblockId, string>(), [], []);
        }

        var found = await statblocks.FindLiveInAsync(campaign, ids, cancellationToken);
        var rules = await statblockRules.FindAsync(campaign, cancellationToken);
        var resolved = await statblockResolver.ResolveAsync(campaign, rules, found, locale, cancellationToken);

        return new OpponentStatblocks(
            resolved.Where(entry => entry.IsBaseAvailable).ToDictionary(entry => entry.Statblock.Id, entry => entry.Data),
            [.. ids.Except(found.Select(statblock => statblock.Id))],
            [.. resolved.Where(entry => !entry.IsBaseAvailable).Select(entry => entry.Statblock)]);
    }
}
