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
    internal async Task EnsureCanStopBeingNpcAsync(Article article, CancellationToken cancellationToken) =>
        await characters.EnsureNoCompanionAsync(article, cancellationToken);

    // KeepsSource: an entry id that only was renamed is still the same stat block.
    internal async Task<(NpcDetails Npc, bool KeepsSource)> ResolveAsync(
        Campaign campaign, Article article, NpcDetailsData data, CancellationToken cancellationToken)
    {
        if (data.Loot?.Any(item => item.Carriers is not (null or 0)) is true)
        {
            throw new InvalidInputException("The loot of an NPC has no carriers. Leave carriers out.");
        }

        var (statblock, keepsSource) = await ResolveStatblockAsync(campaign, article, data.Statblock, cancellationToken);

        return (
            new NpcDetails(
                data.Appearance,
                data.Background,
                data.Motivation,
                data.Relationships,
                data.Rumours,
                data.Secret,
                statblock,
                await loot.ResolveAsync(
                    campaign, article.Npc?.Loot.Value ?? [], data.Loot ?? [], (NpcDetails.LootMaxCount, "An NPC"), cancellationToken)),
            keepsSource);
    }

    internal async Task<(NpcStatblock? Statblock, bool KeepsSource)> ResolveStatblockAsync(
        Campaign campaign, Article article, NpcStatblockData? sent, CancellationToken cancellationToken)
    {
        var current = article.Npc?.Statblock?.Value;
        if (current?.CharacterId is { } linked && sent?.CharacterId != linked)
        {
            await characters.EnsureNoCompanionAsync(article, cancellationToken);
        }

        switch (sent)
        {
            case null:
                return (null, false);

            case { EntryId: null, Choices.Count: > 0 }:
                throw new InvalidInputException("Only the compendium entry of a stat block has choices.");

            case { EntryId: { } entryId, StatblockId: null, CharacterId: null }:
                return await ResolveEntryAsync(campaign, current, entryId, sent, cancellationToken);

            case { EntryId: null, StatblockId: { } statblockId, CharacterId: null }:
                return current?.StatblockId == statblockId
                       || (await statblocks.FindLiveInAsync(campaign, [statblockId], cancellationToken)).Count > 0
                    ? (NpcStatblock.OfStatblock(statblockId), false)
                    : throw new ReferenceNotFoundException("The stat block does not exist in this campaign.");

            case { EntryId: null, StatblockId: null, CharacterId: { } characterId }:
                return await characters.FindByIdAsync(characterId, cancellationToken) is { } character
                       && (character.NpcArticleId ?? character.CompanionArticleId) == article.Id
                    ? (NpcStatblock.OfCharacter(characterId), false)
                    : throw new ReferenceNotFoundException("The character sheet does not belong to this NPC.");

            default:
                throw new InvalidInputException(
                    "An NPC has one of a compendium entry, an own stat block of the campaign and a character sheet as its stat block.");
        }
    }

    // Choices that are only kept need neither the plugin nor an open book.
    private async Task<(NpcStatblock Statblock, bool KeepsSource)> ResolveEntryAsync(
        Campaign campaign,
        NpcStatblock? current,
        string entryId,
        NpcStatblockData data,
        CancellationToken cancellationToken)
    {
        NpcStatblockPick[]? sent = data.Choices is null
            ? null
            : [.. data.Choices.Select(choice => new NpcStatblockPick(choice.Choice, choice.Options))];

        if (current?.EntryId is { } kept)
        {
            var renamed = await replacements.LoadAsync(campaign.RuleSystemId, plugin: null, cancellationToken);
            if (renamed.InId(entryId) == renamed.Resolve(kept).Value)
            {
                if (sent is null or [] || sent.SequenceEqual(current.Choices))
                {
                    return (NpcStatblock.OfEntry(renamed.Resolve(kept), sent ?? current.Choices), true);
                }

                return (await ChooseAsync(campaign, entryId, sent, data.DropsUnofferedChoices, cancellationToken), true);
            }
        }

        return (await ChooseAsync(campaign, entryId, sent ?? [], data.DropsUnofferedChoices, cancellationToken), false);
    }

    private async Task<NpcStatblock> ChooseAsync(
        Campaign campaign, string entryId, NpcStatblockPick[] sent, bool dropsUnoffered, CancellationToken cancellationToken)
    {
        var ruleSet = await rules.RequireAsync(campaign, cancellationToken);
        var entry = await resolver.LoadEntryAsync(campaign, ruleSet, entryId, cancellationToken);
        var statblock = NpcStatblock.OfEntry(entry.Id, sent);
        if (sent.Length == 0)
        {
            return statblock;
        }

        var reading = await resolver.ReadingOfAsync(campaign, entry, cancellationToken);
        var settled = await ruleSet.SettleChoicesAsync(reading, sent, "en", cancellationToken);

        return dropsUnoffered || settled.Choices.SequenceEqual(sent)
            ? NpcStatblock.OfEntry(entry.Id, settled.Choices)
            : throw new InvalidInputException($"The choices do not fit {entry.Id}. {Describe(settled.Offered)}");
    }

    private static string Describe(IReadOnlyList<OfferedStatblockChoice> offered) =>
        offered.Count == 0
            ? "It offers no choices."
            : "It offers: " + string.Join("; ", offered.Select(choice =>
                $"{choice.Id} (pick up to {choice.Count} of {string.Join(", ", choice.Options)})")) + ".";
}
