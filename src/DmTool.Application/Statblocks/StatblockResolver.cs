using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Statblocks;

public sealed class StatblockResolver(
    IStatblockRepository statblocks, ICompendiumRepository compendium, ICompendiumSourceAccess sourceAccess)
{
    internal async Task<CompendiumEntry> LoadEntryAsync(
        Campaign campaign, StatblockRuleSet rules, string entryId, CancellationToken cancellationToken)
    {
        if (!CompendiumEntryId.IsValid(entryId))
        {
            throw new InvalidInputException($"'{entryId}' is no compendium entry id (<system>:<type>:<slug>).");
        }

        var entry = (await compendium.FindByIdsAsync([CompendiumEntryId.From(entryId)], cancellationToken)).SingleOrDefault()
            ?? throw new ReferenceNotFoundException($"The compendium entry {entryId} does not exist.");
        rules.EnsureUsable(entry);

        return entry.IsLocked(await sourceAccess.GetForAsync(campaign, includeOwnBooks: false, cancellationToken))
            ? throw new ReferenceNotFoundException($"The book of the compendium entry {entryId} is not unlocked.")
            : entry;
    }

    internal async Task<(string Name, string Data)> ReadEntryAsync(
        Campaign campaign,
        StatblockRuleSet rules,
        CompendiumEntry entry,
        string locale,
        CancellationToken cancellationToken)
    {
        var access = await sourceAccess.GetForAsync(campaign, includeOwnBooks: false, cancellationToken);
        var name = entry.SelectText(access).Name.Resolve(locale, entry.OriginalLanguage).Text;

        return (name, await rules.ReadAsync(entry, access, locale, cancellationToken));
    }

    internal async Task<IReadOnlyList<ResolvedStatblock>> ResolveAsync(
        Campaign campaign,
        StatblockRuleSet? rules,
        IReadOnlyCollection<Statblock> targets,
        string locale,
        CancellationToken cancellationToken)
    {
        var entries = await ReadBaseEntriesAsync(campaign, rules, targets, locale, cancellationToken);
        StatblockId[] baseIds = [.. targets.Select(target => target.Base?.StatblockId).OfType<StatblockId>().Distinct()];
        var own = (await statblocks.FindLiveInAsync(campaign, baseIds, cancellationToken))
            .Where(statblock => statblock.Base is null)
            .ToDictionary(statblock => statblock.Id, statblock => (statblock.Name, statblock.Data));

        return [.. targets.Select(target => Resolve(target, entries, own))];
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

        var access = await sourceAccess.GetForAsync(campaign, includeOwnBooks: false, cancellationToken);
        foreach (var entry in await compendium.FindByIdsAsync(ids, cancellationToken))
        {
            var isReadable = rules is not null && entry.SystemId == campaign.RuleSystemId && !entry.IsLocked(access);
            read[entry.Id] = (
                entry.SelectText(access).Name.Resolve(locale, entry.OriginalLanguage).Text,
                isReadable ? await rules!.ReadAsync(entry, access, locale, cancellationToken) : null);
        }

        return read;
    }
}
