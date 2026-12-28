using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.Migrations;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Statblocks;

public sealed class StatblockResolver(
    IStatblockRepository statblocks,
    StatblockMigrator migrator,
    CompendiumEntryLookup lookup,
    ICompendiumSourceAccess sourceAccess)
{
    internal async Task<CompendiumEntry> LoadEntryAsync(
        Campaign campaign, StatblockRuleSet rules, string entryId, CancellationToken cancellationToken)
    {
        if (!CompendiumEntryId.IsValid(entryId))
        {
            throw new InvalidInputException($"'{entryId}' is no compendium entry id (<system>:<type>:<slug>).");
        }

        var id = CompendiumEntryId.From(entryId);
        var entry = (await lookup.FindAsync([id], cancellationToken)).GetValueOrDefault(id)
            ?? throw new ReferenceNotFoundException($"The compendium entry {entryId} does not exist.");
        rules.EnsureUsable(entry);

        return entry.IsLocked(await sourceAccess.GetForAsync(campaign, SourceScope.Campaign, cancellationToken))
            ? throw new ReferenceNotFoundException($"The book of the compendium entry {entryId} is not unlocked.")
            : entry;
    }

    internal async Task<EntryReading> ReadingOfAsync(
        Campaign campaign, CompendiumEntry entry, CancellationToken cancellationToken) =>
        entry.Read(await sourceAccess.GetForAsync(campaign, SourceScope.Campaign, cancellationToken));

    internal async Task<(string Name, string Data)> ReadEntryAsync(
        Campaign campaign,
        StatblockRuleSet rules,
        CompendiumEntry entry,
        string locale,
        CancellationToken cancellationToken)
    {
        var access = await sourceAccess.GetForAsync(campaign, SourceScope.Campaign, cancellationToken);
        var reading = entry.Read(access);

        return (reading.NameIn(locale), await rules.ReadAsync(reading, locale, cancellationToken));
    }

    internal async Task<IReadOnlyList<ResolvedStatblock>> ResolveAsync(
        Campaign campaign,
        StatblockRuleSet? rules,
        IReadOnlyCollection<Statblock> targets,
        string locale,
        CancellationToken cancellationToken)
    {
        var current = await migrator.LoadMigratedAsync(targets, campaign, cancellationToken);
        var entries = await ReadBaseEntriesAsync(campaign, rules, current, locale, cancellationToken);
        StatblockId[] baseIds = [.. current.Select(target => target.Base?.StatblockId).OfType<StatblockId>().Distinct()];
        var bases = (await statblocks.FindLiveInAsync(campaign, baseIds, cancellationToken))
            .Where(statblock => statblock.Base is null)
            .ToArray();
        var own = (await migrator.LoadMigratedAsync(bases, campaign, cancellationToken))
            .ToDictionary(statblock => statblock.Id, statblock => (statblock.Name, statblock.Data));

        return [.. current.Select(target => Resolve(target, entries, own))];
    }

    private static ResolvedStatblock Resolve(
        Statblock target,
        Dictionary<CompendiumEntryId, (string Name, string? Data)> entries,
        Dictionary<StatblockId, (string Name, string Data)> own)
    {
        (string? Name, string? Data) found = target.Base switch
        {
            { EntryId: { } id } when entries.TryGetValue(id, out var entry) => entry,
            { StatblockId: { } id } when own.TryGetValue(id, out var statblock) => statblock,
            _ => (null, null),
        };

        return found.Data is null
            ? new ResolvedStatblock(target, target.Data, null, found.Name, IsBaseAvailable: target.Base is null)
            : new ResolvedStatblock(target, Merge(found.Data, target.Data), found.Data, found.Name, IsBaseAvailable: true);
    }

    private static string Merge(string baseData, string overrides)
    {
        var merged = JsonNode.Parse(baseData)!.AsObject();
        foreach (var (field, value) in JsonNode.Parse(overrides)!.AsObject())
        {
            merged[field] = value?.DeepClone();
        }

        return merged.ToJsonString();
    }

    private async Task<Dictionary<CompendiumEntryId, (string Name, string? Data)>> ReadBaseEntriesAsync(
        Campaign campaign,
        StatblockRuleSet? rules,
        IReadOnlyCollection<Statblock> targets,
        string locale,
        CancellationToken cancellationToken)
    {
        CompendiumEntryId[] ids = [.. targets.Select(target => target.Base?.EntryId).OfType<CompendiumEntryId>().Distinct()];
        var read = new Dictionary<CompendiumEntryId, (string, string?)>();
        if (ids.Length == 0)
        {
            return read;
        }

        var access = await sourceAccess.GetForAsync(campaign, SourceScope.Campaign, cancellationToken);
        foreach (var (requested, found) in await lookup.FindAsync(ids, cancellationToken))
        {
            var entry = found.Read(access);
            var isReadable = rules is not null && entry.SystemId == campaign.RuleSystemId && !entry.Restricted;
            read[requested] = (
                entry.NameIn(locale),
                isReadable ? await rules!.ReadAsync(entry, locale, cancellationToken) : null);
        }

        return read;
    }
}
