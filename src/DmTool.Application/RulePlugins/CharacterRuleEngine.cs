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
    EntryReplacementCatalog replacements,
    ICompendiumSourceAccess sourceAccess)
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

    public CharacterRuleSession Open((RuleSystemId Id, int Major) system, RulePlugin? plugin, SourceAccess access)
    {
        var used = plugin ?? throw new RulePluginMissingException(system.Id, system.Major);
        return new CharacterRuleSession(
            engine,
            used,
            (ids, cancellationToken) => LoadOpenAsync(ids, used, system.Id, access, cancellationToken),
            cancellationToken => replacements.LoadAsync(system.Id, used, cancellationToken));
    }

    private async Task<LoadedRuleEntries> LoadOpenAsync(
        IReadOnlyCollection<string> ids,
        RulePlugin plugin,
        RuleSystemId system,
        SourceAccess access,
        CancellationToken cancellationToken)
    {
        CompendiumEntryId[] wanted =
        [
            .. ids.Where(CompendiumEntryId.IsValid).Select(CompendiumEntryId.From).Where(id => id.SystemId == system),
        ];
        var existing = (await lookup.FindAsync(wanted, cancellationToken, plugin))
            .Where(found => !found.Value.IsRemoved)
            .Select(found => (Requested: found.Key.Value, Reading: found.Value.Read(access)))
            .ToLookup(found => found.Reading.Restricted);

        return new LoadedRuleEntries(
            existing[false].ToDictionary(
                found => found.Requested,
                found => (found.Reading.ToRuleEntry(), found.Reading.Id, found.Reading.PackId),
                StringComparer.Ordinal),
            [.. existing[true].Select(found => found.Requested)]);
    }
}
