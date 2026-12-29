using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Articles;

public sealed class LootReferences(UsableEntries usableEntries, EntryReplacementCatalog replacements)
{
    internal async Task<IReadOnlyList<LootItem>> ResolveAsync(
        Campaign campaign,
        IReadOnlyList<LootItem> current,
        IReadOnlyList<LootItemData> sent,
        IReadOnlyList<LootItem> saved,
        (int MaxCount, string Owner) limit,
        CancellationToken cancellationToken)
    {
        if (sent.Count > limit.MaxCount)
        {
            throw new InvalidInputException($"{limit.Owner} must not have more than {limit.MaxCount} loot items.");
        }

        if (sent.Any(item => item.EntryId is null == item.Text is null))
        {
            throw new InvalidInputException("A loot item is either a compendium entry or a text.");
        }

        if (sent.Any(item => item.Text is not null && item.Count is not (null or 1)))
        {
            throw new InvalidInputException("A loot item that is a text says its amount in the text. Leave count out.");
        }

        var renamed = await replacements.LoadAsync(campaign.RuleSystemId, plugin: null, cancellationToken);
        var entryIds = CompendiumEntryIds.Parse([.. sent.Select(item => item.EntryId).OfType<string>()], limit.MaxCount)
            .Select(renamed.Resolve)
            .Distinct();
        var known = current.Select(item => item.EntryId).OfType<CompendiumEntryId>().Select(renamed.Resolve).ToHashSet();
        await usableEntries.RequireAsync(campaign, [.. entryIds.Where(id => !known.Contains(id))], cancellationToken);

        // Nothing sent keeps the count of the same item, because an older Studio, the importer or an agent does not know it.
        var savedCounts = saved
            .Where(item => item.EntryId is not null)
            .ToLookup(item => renamed.Resolve(item.EntryId!.Value), item => item.Count);
        var seen = new Dictionary<CompendiumEntryId, int>();
        LootItem OfSent(LootItemData item)
        {
            if (item.EntryId is not { } sentId)
            {
                return LootItem.OfText(item.Text!);
            }

            var entryId = renamed.Resolve(CompendiumEntryId.From(sentId));
            var occurrence = seen.GetValueOrDefault(entryId);
            seen[entryId] = occurrence + 1;
            var count = item.Count ?? (savedCounts[entryId].Skip(occurrence).Select(kept => (int?)kept).FirstOrDefault() ?? 1);

            return LootItem.OfEntry(entryId, count);
        }

        return [.. sent.Select(OfSent)];
    }
}
