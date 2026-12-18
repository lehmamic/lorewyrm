using System.Text.Json;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Characters;

public sealed class CharacterOptions(
    ICompendiumRepository compendium, ICompendiumSourceAccess sourceAccess, IAuthorizationPolicy policy)
{
    public async Task<SourceAccess> AccessAsync(
        Character character, Campaign? campaign, CancellationToken cancellationToken) =>
        campaign is { IsDeleted: false }
        && campaign.RuleSystemId == character.RuleSystemId
        && policy.Can(campaign.Members, CampaignPermission.View)
            ? await sourceAccess.GetForAsync(campaign, cancellationToken)
            : SourceAccess.OnlyOpen;

    public async Task EnsureOpenAsync(
        Character character, JsonElement state, RulePlugin plugin, SourceAccess access, CancellationToken cancellationToken)
    {
        var ids = CharacterEntryReferences.Of(state);
        ids.ExceptWith(ChosenIn(character));

        await EnsureAllOpenAsync(ids, character.RuleSystemId, plugin, access, cancellationToken);
    }

    public async Task EnsureAllOpenAsync(
        IReadOnlyCollection<string> ids,
        RuleSystemId systemId,
        RulePlugin? plugin,
        SourceAccess access,
        CancellationToken cancellationToken)
    {
        var refused = await FindLockedAsync(ids, systemId, plugin, access, cancellationToken);
        if (refused.Count > 0)
        {
            throw new CharacterOptionLockedException(
                [.. refused.Select(entry => entry.NameIn(LocalizedText.Fallback)).Order(StringComparer.Ordinal)]);
        }
    }

    internal static HashSet<string> ChosenIn(Character character) =>
        character.State is { } finished
            ? CharacterEntryReferences.Of(CharacterState.Read(finished, character.RuleSystemId))
            : [];

    internal static HashSet<string> UsedBy(Character character)
    {
        var ids = ChosenIn(character);
        ids.UnionWith(CharacterPlay.EntriesOf(CharacterPlay.InventoryOf(character)));
        if (character.Calculation is { } calculation)
        {
            using var stats = JsonDocument.Parse(calculation.Stats);
            if (stats.RootElement.TryGetProperty("entries", out var entries))
            {
                ids.UnionWith(entries.EnumerateArray().Select(entry => entry.GetProperty("id").GetString()!));
            }
        }

        return ids;
    }

    internal async Task<IReadOnlyList<LockedEntry>> FindLockedAsync(
        IReadOnlyCollection<string> ids,
        RuleSystemId systemId,
        RulePlugin? plugin,
        SourceAccess access,
        CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var known = (await compendium.FindByIdsAsync(
                [.. ids.Where(CompendiumEntryId.IsValid).Select(CompendiumEntryId.From)], cancellationToken))
            .Where(entry => entry.SystemId == systemId)
            .ToDictionary(entry => entry.Id.Value, StringComparer.Ordinal);
        var pack = plugin is null ? null : PluginPackEntrySource.Parse(plugin.Pack);

        return
        [
            .. ids
                .Where(id => known.TryGetValue(id, out var entry) && !entry.IsRemoved
                    ? entry.IsLocked(access)
                    : pack?.Find(id) is null)
                .Select(id => new LockedEntry(id, known.GetValueOrDefault(id)))
                .OrderBy(entry => entry.Id, StringComparer.Ordinal),
        ];
    }
}
