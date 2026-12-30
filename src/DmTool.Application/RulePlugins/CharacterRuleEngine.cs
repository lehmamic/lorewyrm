using System.Text.Json;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Compendium;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.RulePlugins;

public sealed class CharacterRuleEngine(
    IRuleEngine engine,
    CompendiumEntryLookup lookup,
    ICompendiumSourceAccess sourceAccess,
    ValueNameCatalog valueNames)
{
    public async Task<CharacterRuleSession> OpenAsync(
        Campaign campaign, RulePlugin? plugin, CancellationToken cancellationToken) =>
        Open(
            (campaign.RuleSystemId, campaign.RuleSystemMajor),
            plugin,
            await sourceAccess.GetForAsync(campaign, SourceScope.Character, cancellationToken));

    public async Task<CharacterRuleSession> OpenForCampaignAsync(
        Campaign campaign, RulePlugin? plugin, CancellationToken cancellationToken) =>
        Open(
            (campaign.RuleSystemId, campaign.RuleSystemMajor),
            plugin,
            await sourceAccess.GetForAsync(campaign, SourceScope.Campaign, cancellationToken));

    internal CompendiumEntryLookup StoredEntries => lookup;

    internal ValueNameCatalog ValueNames => valueNames;

    public CharacterRuleSession Open((RuleSystemId Id, int Major) system, RulePlugin? plugin, SourceAccess access) =>
        Open(system, plugin, access, lookup);

    // For what a character already has, also from a closed book or a retired pack. Show nothing of it but ids and quantities.
    internal CharacterRuleSession OpenForOwned((RuleSystemId Id, int Major) system, RulePlugin? plugin, SourceAccess access) =>
        Open(system, plugin, access, lookup, isOwned: true);

    internal CharacterRuleSession Open(
        (RuleSystemId Id, int Major) system,
        RulePlugin? plugin,
        SourceAccess access,
        CompendiumEntryLookup entries,
        bool isOwned = false)
    {
        var used = plugin ?? throw new RulePluginMissingException(system.Id, system.Major);
        return new CharacterRuleSession(
            engine,
            used,
            (ids, cancellationToken) => LoadOpenAsync(ids, used, system.Id, access, entries, isOwned, cancellationToken),
            cancellationToken => entries.LoadReplacementsAsync(system.Id, used, cancellationToken));
    }

    private static async Task<LoadedRuleEntries> LoadOpenAsync(
        IReadOnlyCollection<string> ids,
        RulePlugin plugin,
        RuleSystemId system,
        SourceAccess access,
        CompendiumEntryLookup entries,
        bool isOwned,
        CancellationToken cancellationToken)
    {
        CompendiumEntryId[] wanted =
        [
            .. ids.Where(CompendiumEntryId.IsValid).Select(CompendiumEntryId.From).Where(id => id.SystemId == system),
        ];
        var existing = (await entries.FindAsync(wanted, cancellationToken, plugin))
            .Where(found => isOwned || !found.Value.IsRemoved)
            .Select(found => (Requested: found.Key.Value, Reading: found.Value.Read(isOwned ? OpeningAllOf(found.Value, access) : access)))
            .ToLookup(found => found.Reading.Restricted);

        return new LoadedRuleEntries(
            existing[false].ToDictionary(
                found => found.Requested,
                found => (found.Reading.ToRuleEntry(), found.Reading.Id, new UsedEntry(found.Reading.PackId, found.Reading.Completion?.PackId)),
                StringComparer.Ordinal),
            existing[true].ToDictionary(found => found.Requested, found => found.Reading, StringComparer.Ordinal));
    }

    private static SourceAccess OpeningAllOf(CompendiumEntry entry, SourceAccess access) =>
        access.FollowedBy(new SourceAccess(
            entry.Views.Where(view => view.Kind == SourceKind.Book)
                .Select(view => BookId.Of(entry.SystemId, view.Source))
                .ToHashSet()));
}
