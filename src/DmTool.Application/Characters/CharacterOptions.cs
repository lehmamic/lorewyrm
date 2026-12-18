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
        if (character.State is { } finished)
        {
            ids.ExceptWith(CharacterEntryReferences.Of(CharacterState.Read(finished, character.RuleSystemId)));
        }

        if (ids.Count == 0)
        {
            return;
        }

        var known = (await compendium.FindByIdsAsync(
                [.. ids.Where(CompendiumEntryId.IsValid).Select(CompendiumEntryId.From)], cancellationToken))
            .Where(entry => !entry.IsRemoved && entry.SystemId == character.RuleSystemId)
            .ToDictionary(entry => entry.Id.Value, StringComparer.Ordinal);
        var pack = PluginPackEntrySource.Parse(plugin.Pack);

        string[] refused =
        [
            .. ids
                .Where(id => known.TryGetValue(id, out var entry) ? entry.IsLocked(access) : pack.Find(id) is null)
                .Select(id => known.TryGetValue(id, out var entry)
                    ? entry.SelectText(access).Name.Resolve(LocalizedText.Fallback, entry.OriginalLanguage).Text
                    : id)
                .Order(StringComparer.Ordinal),
        ];
        if (refused.Length > 0)
        {
            throw new CharacterOptionLockedException(refused);
        }
    }
}
