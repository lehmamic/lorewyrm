using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.Sessions;
using DmTool.Application.Statblocks;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Encounters;

public sealed class EncounterReferences(
    IArticleRepository articles,
    ISessionRepository sessions,
    IStatblockRepository statblocks,
    StatblockRules rules,
    UsableEntries usableEntries,
    LootReferences loot,
    EntryReplacementCatalog replacements)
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

        LootItem[] knownLoot = [.. current.SelectMany(combatant => combatant.Loot)];
        var combatants = new List<Combatant>(sent.Count);

        foreach (var (data, source) in sent.Zip(sources))
        {
            var items = await loot.ResolveAsync(
                campaign, knownLoot, data.Loot ?? [], (Combatant.MaxLoot, "A combatant"), cancellationToken);
            combatants.Add(new Combatant(
                data.Id ?? CombatantId.New(), data.Name, source, data.Side, data.Quantity, items));
        }

        return combatants;
    }

    internal Task<IReadOnlyList<Combatant>> ResolveNewAsync(
        Campaign campaign, IReadOnlyList<CombatantData> sent, CancellationToken cancellationToken) =>
        ResolveAsync(campaign, [], [.. sent.Select(data => data with { Id = null })], cancellationToken);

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
    }
}
