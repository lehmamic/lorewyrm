using System.Text.Json;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Characters;

public sealed class CharacterOptions(
    CompendiumEntryLookup lookup,
    EntryReplacementCatalog replacements,
    ICompendiumSourceAccess sourceAccess,
    CharacterAccess characterAccess,
    IAuthorizationPolicy policy)
{
    public Task<SourceAccess> AccessAsync(
        Character character, Campaign? campaign, CancellationToken cancellationToken) =>
        AccessAsync(
            character,
            campaign,
            characterAccess.IsOwner(character) ? SourceScope.Character : SourceScope.OthersCharacter,
            cancellationToken);

    private async Task<SourceAccess> AccessAsync(
        Character character, Campaign? campaign, SourceScope scope, CancellationToken cancellationToken) =>
        campaign is { IsDeleted: false }
            && campaign.RuleSystemId == character.RuleSystemId
            && policy.Can(campaign.Members, CampaignPermission.View)
            ? await sourceAccess.GetForAsync(campaign, scope, cancellationToken)
            : await sourceAccess.GetAsync(null, scope, cancellationToken);

    internal async Task<bool> UsesOtherLayersAsync(
        Character character, Campaign? campaign, CharacterCalculation calculation, CancellationToken cancellationToken) =>
        calculation.UsedEntries is { Count: > 0 } used
        && calculation.UsesOtherLayersThan(
            (await lookup.FindAsync([.. used.Keys], cancellationToken)).Values,
            await AccessAsync(
                character,
                campaign,
                characterAccess.IsOwner(character) ? SourceScope.Character : SourceScope.Campaign,
                cancellationToken));

    internal async Task<SourceAccess> AccessForMigrationAsync(
        Character character, Campaign? campaign, bool withBooksOfCaller, CancellationToken cancellationToken)
    {
        var access = await sourceAccess.GetForOwnerAsync(
            character.OwnerId, CharacterRules.PlaysBy(character, campaign) ? campaign : null, cancellationToken);

        return withBooksOfCaller && characterAccess.IsOwner(character)
            ? (await AccessAsync(character, campaign, cancellationToken)).FollowedBy(access)
            : access;
    }

    internal static async Task<IReadOnlyList<LockedEntry>> FindInLockedBooksAsync(
        IReadOnlyCollection<string> ids,
        RuleSystemId systemId,
        RulePlugin plugin,
        SourceAccess access,
        CompendiumEntryLookup entries,
        CancellationToken cancellationToken) =>
    [
        .. (await FindKnownAsync(ids, systemId, plugin, entries, cancellationToken)).Values
            .DistinctBy(entry => entry.Id)
            .Where(entry => !entry.IsRemoved && entry.IsLocked(access))
            .Select(entry => new LockedEntry(entry.Id.Value, entry))
            .OrderBy(entry => entry.Id, StringComparer.Ordinal),
    ];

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

    internal async Task EnsureReleasedAsync(
        Character character,
        CompendiumEntryId id,
        PluginAdditionKind kind,
        RulePlugin plugin,
        SourceAccess access,
        CancellationToken cancellationToken)
    {
        var stored = (await lookup.FindAsync([id], cancellationToken, plugin)).GetValueOrDefault(id) is
            { IsRemoved: false } found && found.SystemId == character.RuleSystemId
                ? found
                : null;
        var packed = id.SystemId == character.RuleSystemId ? PluginPackEntrySource.Of(plugin).Find(id.Value) : null;
        if (stored is null && packed is null)
        {
            throw new ReferenceNotFoundException($"The rule system has no entry '{id.Value}'.");
        }

        await EnsureAllOpenAsync([id.Value], character.RuleSystemId, plugin, access, cancellationToken);

        var renamed = await replacements.LoadAsync(character.RuleSystemId, plugin, cancellationToken);
        var filter = PluginEntryFilter.Parse(renamed.InJson(kind.From));
        var isReleased = stored?.Read(access) is { } shown
            ? filter.Matches(id.Value, shown.Type, shown.Tags)
            : filter.Matches(id.Value, id.Type, TagsOf(packed!.Value));
        if (!isReleased)
        {
            throw new InvalidInputException($"The entry '{id.Value}' cannot be added as '{kind.Id}'.");
        }
    }

    private static string[] TagsOf(JsonElement entry) =>
        entry.TryGetProperty("tags", out var tags)
            ? [.. tags.EnumerateArray().Select(tag => tag.GetString()!)]
            : [];

    private static HashSet<string> ChosenIn(Character character) =>
        character.State is { } finished
            ? CharacterEntryReferences.Of(CharacterState.Read(finished, character.RuleSystemId))
            : [];

    internal Task EnsureNothingBlocksAsync(
        Character character, JsonElement state, RulePlugin plugin, SourceAccess access, CancellationToken cancellationToken)
    {
        var ids = ItemsOf(character);
        if (!CharacterPlay.HasOwnInventory(character))
        {
            ids.ExceptWith(ChosenIn(character));
        }

        ids.UnionWith(CharacterEntryReferences.Of(state));
        return EnsureAllOpenAsync(ids, character.RuleSystemId, plugin, access, cancellationToken);
    }

    internal async Task<IReadOnlyList<LockedEntry>> FindLockedInAsync(
        Character character, RulePlugin? plugin, SourceAccess access, CancellationToken cancellationToken)
    {
        var chosen = ChosenIn(character);
        var items = ItemsOf(character);
        var used = GrantedIn(character);
        used.UnionWith(chosen);
        used.UnionWith(items);
        used.UnionWith(character.Additions.Select(addition => addition.EntryId.Value));

        return
        [
            .. (await FindLockedAsync(used, character.RuleSystemId, plugin, access, cancellationToken))
                .Select(entry => entry with { IsChosen = chosen.Contains(entry.Id), IsItem = items.Contains(entry.Id) })
                .Where(entry => entry.IsChosen || entry.IsItem || entry.Entry is { IsRemoved: false }),
        ];
    }

    private static HashSet<string> ItemsOf(Character character) =>
        CharacterPlay.EntriesOf(CharacterPlay.InventoryOf(character)).ToHashSet(StringComparer.Ordinal);

    private static HashSet<string> GrantedIn(Character character)
    {
        if (character.Calculation is not { } calculation)
        {
            return [];
        }

        using var stats = JsonDocument.Parse(calculation.Stats);
        return stats.RootElement.TryGetProperty("entries", out var entries)
            ? entries.EnumerateArray().Select(entry => entry.GetProperty("id").GetString()!).ToHashSet(StringComparer.Ordinal)
            : [];
    }

    private async Task<IReadOnlyList<LockedEntry>> FindLockedAsync(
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

        var known = await FindKnownAsync(ids, systemId, plugin, lookup, cancellationToken);
        var pack = plugin is null ? null : PluginPackEntrySource.Of(plugin);
        var renamed = await replacements.LoadAsync(systemId, plugin, cancellationToken);

        return
        [
            .. ids
                .Where(id => known.TryGetValue(id, out var entry) && !entry.IsRemoved
                    ? entry.IsLocked(access)
                    : pack?.Find(renamed.InId(id)) is null)
                .Select(id => new LockedEntry(id, known.GetValueOrDefault(id)))
                .OrderBy(entry => entry.Id, StringComparer.Ordinal),
        ];
    }

    private static async Task<Dictionary<string, CompendiumEntry>> FindKnownAsync(
        IReadOnlyCollection<string> ids,
        RuleSystemId systemId,
        RulePlugin? plugin,
        CompendiumEntryLookup entries,
        CancellationToken cancellationToken) =>
        (await entries.FindAsync(
                [.. ids.Where(CompendiumEntryId.IsValid).Select(CompendiumEntryId.From)], cancellationToken, plugin))
            .Where(found => found.Value.SystemId == systemId)
            .ToDictionary(found => found.Key.Value, found => found.Value, StringComparer.Ordinal);
}
