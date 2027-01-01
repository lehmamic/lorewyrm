using System.Text.Json;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Play;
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
    ICompendiumRepository compendium,
    IAuthorizationPolicy policy)
{
    private const int SearchPage = 200;

    public async Task<SourceAccess> AccessAsync(
        Character character, Campaign? campaign, CancellationToken cancellationToken)
    {
        var scope = characterAccess.IsOwner(character) ? SourceScope.Character : SourceScope.Campaign;

        return campaign is { IsDeleted: false }
            && campaign.RuleSystemId == character.RuleSystemId
            && policy.Can(campaign.Members, CampaignPermission.View)
            ? await sourceAccess.GetForAsync(campaign, scope, cancellationToken)
            : await sourceAccess.GetAsync(null, scope, cancellationToken);
    }

    internal async Task<(PluginEntryFilter Filter, IReadOnlyList<string> Ids)> OfferedIdsAsync(
        JsonElement? declared, RuleSystemId systemId, RulePlugin plugin, SourceAccess access, CancellationToken cancellationToken)
    {
        var renamed = await lookup.LoadReplacementsAsync(systemId, plugin, cancellationToken);
        var filter = declared is { } given
            ? PluginEntryFilter.Parse(renamed.InJson(given))
            : new PluginEntryFilter(null, null, null, null, null);
        var pack = PluginPackEntrySource.Of(plugin);
        var ids = pack.Ids
            .Where(id => pack.Find(id) is { } entry && filter.Matches(id, entry.GetProperty("type").GetString()!, TagsOf(entry)))
            .ToList();
        ids.AddRange(filter.Ids ?? await SearchAsync(filter, systemId, access, cancellationToken));
        var closed = await ClosedAsync(ids, plugin, access, cancellationToken);

        return (filter, [.. ids.Where(id => !closed.Contains(id)).Distinct(StringComparer.Ordinal)]);
    }

    // A stored entry of a closed book is not offered, also where the pack has one of the same id
    internal async Task<IReadOnlySet<string>> ClosedAsync(
        IReadOnlyCollection<string> ids, RulePlugin plugin, SourceAccess access, CancellationToken cancellationToken) =>
        (await lookup.FindAsync(
            [.. ids.Where(CompendiumEntryId.IsValid).Select(CompendiumEntryId.From)], cancellationToken, plugin))
            .Where(found => !found.Value.IsRemoved && found.Value.IsLocked(access))
            .Select(found => found.Key.Value)
            .ToHashSet(StringComparer.Ordinal);

    private async Task<IReadOnlyList<string>> SearchAsync(
        PluginEntryFilter filter, RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken)
    {
        var found = new List<string>();
        while (true)
        {
            var page = await compendium.SearchAsync(
                new CompendiumSearch(
                    systemId,
                    access,
                    filter.Types ?? [],
                    Text: null,
                    found.Count,
                    SearchPage,
                    Tags: filter.Tags,
                    AnyTags: filter.AnyTags),
                cancellationToken);
            found.AddRange(page.Entries.Select(entry => entry.Id.Value));
            if (page.Entries.Count == 0 || found.Count >= page.TotalCount)
            {
                return found;
            }
        }
    }

    internal async Task<bool> UsesOtherLayersAsync(
        Character character, Campaign? campaign, CharacterCalculation calculation, CancellationToken cancellationToken) =>
        calculation.UsedEntries is { Count: > 0 } used
        && calculation.UsesOtherLayersThan(
            (await lookup.FindAsync([.. used.Keys], cancellationToken)).Values,
            await AccessAsync(character, campaign, cancellationToken));

    internal async Task<SourceAccess> AccessOfOwnerAsync(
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
        ids.ExceptWith(ReferencesIn(character, character.WorkflowBase));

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
        var found = await TypeAndTagsAsync(id.Value, character.RuleSystemId, plugin, access, cancellationToken)
                    ?? throw new ReferenceNotFoundException($"The rule system has no entry '{id.Value}'.");

        await EnsureAllOpenAsync([id.Value], character.RuleSystemId, plugin, access, cancellationToken);

        var renamed = await replacements.LoadAsync(character.RuleSystemId, plugin, cancellationToken);
        if (!PluginEntryFilter.Parse(renamed.InJson(kind.From)).Matches(id.Value, found.Type, found.Tags))
        {
            throw new InvalidInputException($"The entry '{id.Value}' cannot be added as '{kind.Id}'.");
        }
    }

    // Port of mayHold in additions.ts of the plugin API, for the pairs of item and held entry that are new
    internal async Task EnsureMayHoldAsync(
        IReadOnlyCollection<(string Item, string Held)> held,
        RuleSystemId systemId,
        RulePlugin plugin,
        SourceAccess access,
        CancellationToken cancellationToken)
    {
        if (held.Count == 0)
        {
            return;
        }

        var renamed = await replacements.LoadAsync(systemId, plugin, cancellationToken);
        var contents = ItemContents.Of(plugin.Pack, renamed);
        foreach (var (item, entry) in held)
        {
            var carrier = await TypeAndTagsAsync(item, systemId, plugin, access, cancellationToken);
            var content = carrier is { } known
                ? contents.FirstOrDefault(one => one.Items.Matches(item, known.Type, known.Tags))
                : null;
            if (content is null)
            {
                throw new InvalidInputException(
                    $"The item '{item}' holds no entry, so remove what it holds. The rule plugin names the items that do in itemContents.");
            }

            if (await TypeAndTagsAsync(entry, systemId, plugin, access, cancellationToken) is not { } found
                || !content.Holds.Matches(entry, found.Type, found.Tags))
            {
                throw new InvalidInputException($"The item '{item}' cannot hold '{entry}'. Choose an entry it may hold.");
            }
        }
    }

    // The stored entry wins over one of the pack with the same id
    private async Task<(string Type, IReadOnlyCollection<string> Tags)?> TypeAndTagsAsync(
        string id, RuleSystemId systemId, RulePlugin plugin, SourceAccess access, CancellationToken cancellationToken)
    {
        if (!CompendiumEntryId.IsValid(id))
        {
            return null;
        }

        var entryId = CompendiumEntryId.From(id);
        if ((await lookup.FindAsync([entryId], cancellationToken, plugin)).GetValueOrDefault(entryId) is
                { IsRemoved: false } stored
            && stored.SystemId == systemId)
        {
            var shown = stored.Read(access);
            return (shown.Type, shown.Tags);
        }

        return entryId.SystemId == systemId && PluginPackEntrySource.Of(plugin).Find(id) is { } packed
            ? (entryId.Type, TagsOf(packed))
            : null;
    }

    private static string[] TagsOf(JsonElement entry) =>
        entry.TryGetProperty("tags", out var tags)
            ? [.. tags.EnumerateArray().Select(tag => tag.GetString()!)]
            : [];

    private static HashSet<string> ChosenIn(Character character) => ReferencesIn(character, character.State);

    private static HashSet<string> ReferencesIn(Character character, string? state) =>
        state is { } finished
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
