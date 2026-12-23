using System.Text.Json;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.RulePlugins;

public sealed class CharacterRuleEngine(
    IRuleEngine engine, ICompendiumRepository compendium, ICompendiumSourceAccess sourceAccess)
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

    public CharacterRuleSession Open((RuleSystemId Id, int Major) system, RulePlugin? plugin, SourceAccess access) =>
        Open(system, plugin, access, compendium);

    internal CharacterRuleSession Open(
        (RuleSystemId Id, int Major) system, RulePlugin? plugin, SourceAccess access, ICompendiumEntryReader entries) =>
        new(
            engine,
            plugin ?? throw new RulePluginMissingException(system.Id, system.Major),
            (ids, cancellationToken) => LoadOpenAsync(ids, system.Id, access, entries, cancellationToken));

    internal ICompendiumEntryReader StoredEntries => compendium;

    private static async Task<LoadedRuleEntries> LoadOpenAsync(
        IReadOnlyCollection<string> ids,
        RuleSystemId system,
        SourceAccess access,
        ICompendiumEntryReader entries,
        CancellationToken cancellationToken)
    {
        CompendiumEntryId[] wanted =
        [
            .. ids.Where(CompendiumEntryId.IsValid).Select(CompendiumEntryId.From).Where(id => id.SystemId == system),
        ];
        var existing = (await entries.FindByIdsAsync(wanted, cancellationToken))
            .Where(entry => !entry.IsRemoved)
            .Select(entry => entry.Read(access))
            .ToLookup(entry => entry.Restricted);

        return new LoadedRuleEntries(
            existing[false].ToDictionary(
                entry => entry.Id.Value, entry => (entry.ToRuleEntry(), entry.PackId), StringComparer.Ordinal),
            [.. existing[true].Select(entry => entry.Id.Value)]);
    }
}
