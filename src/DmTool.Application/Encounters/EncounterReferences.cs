using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Application.Sessions;
using DmTool.Application.Statblocks;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Encounters;

public sealed class EncounterReferences(
    IArticleRepository articles,
    ISessionRepository sessions,
    IStatblockRepository statblocks,
    ICharacterRepository characters,
    StatblockRules rules,
    UsableEntries usableEntries,
    LootReferences loot,
    EntryReplacementCatalog replacements,
    RulePluginSelection plugins)
{
    internal Task EnsureScenesAsync(
        Campaign campaign, IEnumerable<ArticleId> sceneIds, CancellationToken cancellationToken) =>
        articles.EnsureScenesAsync(
            [.. sceneIds.Distinct()], campaign.Id, "The scene is not available in this campaign.", cancellationToken);

    internal async Task<IReadOnlyList<ArticleId>> AvailableScenesAsync(
        Campaign campaign, IReadOnlyList<ArticleId> sceneIds, CancellationToken cancellationToken)
    {
        var available = (await articles.ListByIdsAsync(sceneIds, cancellationToken))
            .Where(article => article.IsSceneOf(campaign.Id))
            .Select(article => article.Id)
            .ToHashSet();

        return [.. sceneIds.Where(available.Contains)];
    }

    internal async Task EnsureSessionAsync(Campaign campaign, SessionId? sessionId, CancellationToken cancellationToken)
    {
        if (sessionId is { } id
            && !(await sessions.FindByIdsAsync([id], cancellationToken))
                .Any(session => !session.IsDeleted && session.CampaignId == campaign.Id))
        {
            throw new ReferenceNotFoundException("The session is not available in this campaign.");
        }
    }

    internal async Task EnsureParticipantsAsync(
        Encounter encounter, Campaign campaign, IReadOnlyList<CharacterId> wanted, CancellationToken cancellationToken)
    {
        CharacterId[] added = [.. wanted.Except(encounter.ParticipantIds ?? [])];
        if (added.Length == 0)
        {
            return;
        }

        var party = encounter.PartyAmong(await characters.ListByCampaignAsync(campaign.Id, cancellationToken));
        if (added.Except(party.Select(character => character.Id)).Any())
        {
            throw new ReferenceNotFoundException("A character does not play in this campaign.");
        }
    }

    internal async Task<IReadOnlyList<Combatant>> ResolveAsync(
        Campaign campaign,
        IReadOnlyList<Combatant> current,
        IReadOnlyList<CombatantData> sent,
        CancellationToken cancellationToken)
    {
        if (sent.Count > Encounter.MaxCombatants)
        {
            throw new InvalidInputException($"An encounter has at most {Encounter.MaxCombatants} combatants.");
        }

        var renamed = await replacements.LoadAsync(campaign.RuleSystemId, plugin: null, cancellationToken);
        CombatantSource Resolved(CombatantSource source) =>
            source.EntryId is { } entryId ? CombatantSource.OfEntry(renamed.Resolve(entryId)) : source;

        CombatantSource[] sources = [.. sent.Select(Source).Select(Resolved)];
        await EnsureAvailableAsync(
            campaign, [.. sources.Except(current.Select(combatant => Resolved(combatant.Source)))], cancellationToken);

        LootItem[] knownLoot = [.. current.SelectMany(combatant => combatant.Loot).Select(loot => loot.Item)];
        LootItem Renamed(LootItem item) =>
            item.EntryId is { } entryId ? LootItem.OfEntry(renamed.Resolve(entryId), item.Count) : item;
        var combatants = new List<Combatant>(sent.Count);

        foreach (var (data, source) in sent.Zip(sources))
        {
            var saved = current.FirstOrDefault(combatant => combatant.Id == data.Id)?.Loot ?? [];
            var items = await loot.ResolveAsync(
                campaign,
                knownLoot,
                data.Loot ?? [],
                [.. saved.Select(own => own.Item)],
                (Combatant.MaxLoot, "A combatant"),
                cancellationToken);
            combatants.Add(new Combatant(
                data.Id ?? CombatantId.New(),
                data.Name,
                source,
                data.Side,
                data.Quantity,
                WithCarriers(items, data.Loot ?? [], saved.ToLookup(loot => Renamed(loot.Item).Key, loot => loot.Carriers))));
        }

        return combatants;
    }

    internal async Task<IReadOnlyList<EncounterHazard>> ResolveHazardsAsync(
        Campaign campaign,
        IReadOnlyList<EncounterHazard> current,
        IReadOnlyList<HazardData> sent,
        CancellationToken cancellationToken)
    {
        if (sent.Count > Encounter.MaxHazards)
        {
            throw new InvalidInputException($"An encounter has at most {Encounter.MaxHazards} hazards.");
        }

        var renamed = await replacements.LoadAsync(campaign.RuleSystemId, plugin: null, cancellationToken);
        CompendiumEntryId[] entryIds =
            [.. sent.Select(data => renamed.Resolve(CompendiumEntryIds.Parse([data.EntryId], 1)[0]))];
        // What is there already stays, so that a book locked later does not block the other changes.
        await EnsureHazardsAsync(
            campaign,
            [.. entryIds.Except(current.Select(hazard => renamed.Resolve(hazard.EntryId)))],
            cancellationToken);

        return
        [
            .. sent.Zip(entryIds, (data, entryId) => new EncounterHazard(
                data.Id ?? HazardId.New(), data.Name, entryId, data.Quantity, data.Note, data.Initiative, data.Level)),
        ];
    }

    private async Task EnsureHazardsAsync(
        Campaign campaign, CompendiumEntryId[] entryIds, CancellationToken cancellationToken)
    {
        if (entryIds.Length == 0)
        {
            return;
        }

        var entries = await usableEntries.RequireAsync(campaign, entryIds, cancellationToken);
        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var definition = plugin is null ? null : HazardDefinition.Find(plugin.Pack);
        if (definition is null)
        {
            throw new InvalidInputException($"The rule system {campaign.RuleSystemId} has no hazards.");
        }

        foreach (var entry in entries.Where(entry => !definition.EntryTypes.Contains(entry.Type, StringComparer.Ordinal)))
        {
            throw new InvalidInputException(
                $"The compendium entry {entry.Id} is no hazard, one is of the type {string.Join(", ", definition.EntryTypes)}.");
        }
    }

    internal Task<IReadOnlyList<Combatant>> ResolveNewAsync(
        Campaign campaign, IReadOnlyList<CombatantData> sent, CancellationToken cancellationToken) =>
        ResolveAsync(campaign, [], [.. sent.Select(data => data with { Id = null })], cancellationToken);

    // Nothing sent keeps what is saved for the same item, because an older Studio or an agent does not know the field.
    private static IReadOnlyList<CombatantLoot> WithCarriers(
        IReadOnlyList<LootItem> items,
        IReadOnlyList<LootItemData> sent,
        ILookup<(CompendiumEntryId?, string?), int?> saved)
    {
        var seen = new Dictionary<(CompendiumEntryId?, string?), int>();

        return
        [
            .. items.Select((item, index) =>
            {
                var occurrence = seen.GetValueOrDefault(item.Key);
                seen[item.Key] = occurrence + 1;

                return new CombatantLoot(item, sent[index].Carriers switch
                {
                    null => saved[item.Key].ElementAtOrDefault(occurrence),
                    0 => null,
                    var carriers => carriers,
                });
            }),
        ];
    }

    private static CombatantSource Source(CombatantData data) =>
        data switch
        {
            { EntryId: { } entryId, StatblockId: null, NpcId: null } =>
                CombatantSource.OfEntry(CompendiumEntryIds.Parse([entryId], 1)[0]),
            { EntryId: null, StatblockId: { } statblockId, NpcId: null } => CombatantSource.OfStatblock(statblockId),
            { EntryId: null, StatblockId: null, NpcId: { } npcId } => CombatantSource.OfNpc(npcId),
            _ => throw new InvalidInputException(
                "A combatant is exactly one of a compendium entry, a stat block of the campaign and an NPC."),
        };

    private async Task EnsureAvailableAsync(
        Campaign campaign, CombatantSource[] sources, CancellationToken cancellationToken)
    {
        CompendiumEntryId[] entryIds = [.. sources.Select(source => source.EntryId).OfType<CompendiumEntryId>()];
        if (entryIds.Length > 0)
        {
            var entries = await usableEntries.RequireAsync(campaign, entryIds, cancellationToken);
            var ruleSet = await rules.FindAsync(campaign, cancellationToken);
            foreach (var entry in entries)
            {
                ruleSet?.EnsureUsable(entry);
            }
        }

        StatblockId[] statblockIds = [.. sources.Select(source => source.StatblockId).OfType<StatblockId>()];
        if ((await statblocks.FindLiveInAsync(campaign, statblockIds, cancellationToken)).Count != statblockIds.Length)
        {
            throw new ReferenceNotFoundException("The stat block does not exist in this campaign.");
        }

        ArticleId[] npcIds = [.. sources.Select(source => source.NpcId).OfType<ArticleId>()];
        if (npcIds.Length > 0
            && (await articles.ListByIdsAsync(npcIds, cancellationToken))
                .Count(article => article.IsNpcOf(campaign.Id)) != npcIds.Length)
        {
            throw new ReferenceNotFoundException("The NPC does not exist in this campaign.");
        }

        if (npcIds.Length > 0
            && (await characters.ListByCampaignAsync(campaign.Id, cancellationToken))
                .Any(character => character.CompanionArticleId is { } companion && npcIds.Contains(companion)))
        {
            throw new InvalidInputException("This NPC accompanies the group and takes part as one of its characters.");
        }
    }
}
