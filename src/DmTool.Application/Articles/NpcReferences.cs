using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.Statblocks;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Articles;

public sealed class NpcReferences(
    IStatblockRepository statblocks,
    StatblockRules rules,
    StatblockResolver resolver,
    ICompendiumRepository compendium,
    ICompendiumSourceAccess sourceAccess,
    ICharacterRepository characters)
{
    internal async Task<NpcDetails> ResolveAsync(
        Campaign campaign, Article article, NpcDetailsData data, CancellationToken cancellationToken) =>
        new(
            data.Appearance,
            data.Background,
            data.Motivation,
            data.Relationships,
            data.Rumours,
            data.Secret,
            await ResolveStatblockAsync(campaign, article, data.Statblock, cancellationToken),
            await ResolveLootAsync(campaign, article.Npc?.Loot.Value ?? [], data.Loot ?? [], cancellationToken));

    private async Task<NpcStatblock?> ResolveStatblockAsync(
        Campaign campaign, Article article, NpcStatblockData? sent, CancellationToken cancellationToken)
    {
        var current = article.Npc?.Statblock?.Value;
        switch (sent)
        {
            case null:
                return null;

            case { EntryId: { } entryId, StatblockId: null, CharacterId: null }:
                if (current?.EntryId?.Value == entryId)
                {
                    return current;
                }

                var ruleSet = await rules.RequireAsync(campaign, cancellationToken);
                return NpcStatblock.OfEntry((await resolver.LoadEntryAsync(campaign, ruleSet, entryId, cancellationToken)).Id);

            case { EntryId: null, StatblockId: { } statblockId, CharacterId: null }:
                return current?.StatblockId == statblockId
                       || (await statblocks.FindLiveInAsync(campaign, [statblockId], cancellationToken)).Count > 0
                    ? NpcStatblock.OfStatblock(statblockId)
                    : throw new ReferenceNotFoundException("The stat block does not exist in this campaign.");

            case { EntryId: null, StatblockId: null, CharacterId: { } characterId }:
                return await characters.FindByIdAsync(characterId, cancellationToken) is { } character
                       && character.NpcArticleId == article.Id
                    ? NpcStatblock.OfCharacter(characterId)
                    : throw new ReferenceNotFoundException("The character sheet does not belong to this NPC.");

            default:
                throw new InvalidInputException(
                    "An NPC has one of a compendium entry, an own stat block of the campaign and a character sheet as its stat block.");
        }
    }

    private async Task<IReadOnlyList<LootItem>> ResolveLootAsync(
        Campaign campaign,
        IReadOnlyList<LootItem> current,
        IReadOnlyList<LootItemData> sent,
        CancellationToken cancellationToken)
    {
        if (sent.Count > NpcDetails.LootMaxCount)
        {
            throw new InvalidInputException($"An NPC must not have more than {NpcDetails.LootMaxCount} loot items.");
        }

        if (sent.Any(item => item.EntryId is null == item.Text is null))
        {
            throw new InvalidInputException("A loot item is either a compendium entry or a text.");
        }

        var entryIds = CompendiumEntryIds.Parse([.. sent.Select(item => item.EntryId).OfType<string>()], NpcDetails.LootMaxCount);
        var known = current.Select(item => item.EntryId).OfType<CompendiumEntryId>().ToHashSet();
        await EnsureAvailableAsync(campaign, [.. entryIds.Where(id => !known.Contains(id))], cancellationToken);

        return
        [
            .. sent.Select(item => item.EntryId is { } entryId
                ? LootItem.OfEntry(CompendiumEntryId.From(entryId))
                : LootItem.OfText(item.Text!)),
        ];
    }

    private async Task EnsureAvailableAsync(
        Campaign campaign, IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return;
        }

        var access = await sourceAccess.GetForAsync(campaign, cancellationToken);
        var entries = (await compendium.FindByIdsAsync(ids, cancellationToken)).ToDictionary(entry => entry.Id);

        foreach (var id in ids)
        {
            if (!entries.TryGetValue(id, out var entry))
            {
                throw new ReferenceNotFoundException($"The compendium entry {id} does not exist.");
            }

            if (entry.SystemId != campaign.RuleSystemId)
            {
                throw new InvalidInputException($"The compendium entry {id} does not belong to {campaign.RuleSystemId}.");
            }

            if (entry.IsLocked(access))
            {
                throw new ReferenceNotFoundException($"The book of the compendium entry {id} is not unlocked.");
            }
        }
    }
}
