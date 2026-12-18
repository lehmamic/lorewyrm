using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Articles;

public sealed class LootReferences(UsableEntries usableEntries)
{
    internal async Task<IReadOnlyList<LootItem>> ResolveAsync(
        Campaign campaign,
        IReadOnlyList<LootItem> current,
        IReadOnlyList<LootItemData> sent,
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

        var entryIds = CompendiumEntryIds.Parse([.. sent.Select(item => item.EntryId).OfType<string>()], limit.MaxCount);
        var known = current.Select(item => item.EntryId).OfType<CompendiumEntryId>().ToHashSet();
        await usableEntries.RequireAsync(campaign, [.. entryIds.Where(id => !known.Contains(id))], cancellationToken);

        return
        [
            .. sent.Select(item => item.EntryId is { } entryId
                ? LootItem.OfEntry(CompendiumEntryId.From(entryId))
                : LootItem.OfText(item.Text!)),
        ];
    }
}
