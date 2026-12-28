using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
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
    ICharacterRepository characters,
    LootReferences loot,
    EntryReplacementCatalog replacements)
{
    internal async Task<NpcDetails> ResolveAsync(
        Campaign campaign, Article article, NpcDetailsData data, CancellationToken cancellationToken)
    {
        if (data.Loot?.Any(item => item.Carriers is not (null or 0)) is true)
        {
            throw new InvalidInputException("The loot of an NPC has no carriers. Leave carriers out.");
        }

        return new(
            data.Appearance,
            data.Background,
            data.Motivation,
            data.Relationships,
            data.Rumours,
            data.Secret,
            await ResolveStatblockAsync(campaign, article, data.Statblock, cancellationToken),
            await loot.ResolveAsync(
                campaign, article.Npc?.Loot.Value ?? [], data.Loot ?? [], (NpcDetails.LootMaxCount, "An NPC"), cancellationToken));
    }

    internal async Task<NpcStatblock?> ResolveStatblockAsync(
        Campaign campaign, Article article, NpcStatblockData? sent, CancellationToken cancellationToken)
    {
        var current = article.Npc?.Statblock?.Value;
        switch (sent)
        {
            case null:
                return null;

            case { EntryId: { } entryId, StatblockId: null, CharacterId: null }:
                if (current?.EntryId is { } kept)
                {
                    var renamed = await replacements.LoadAsync(campaign.RuleSystemId, plugin: null, cancellationToken);
                    if (renamed.InId(entryId) == renamed.Resolve(kept).Value)
                    {
                        return NpcStatblock.OfEntry(renamed.Resolve(kept));
                    }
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
}
