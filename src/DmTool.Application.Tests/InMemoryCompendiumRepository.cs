using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Tests;

internal sealed class InMemoryCompendiumRepository : ICompendiumRepository
{
    private readonly Dictionary<CompendiumEntryId, CompendiumEntry> _entries = [];

    public InMemoryEntryReplacementRepository Replacements { get; } = new();

    public int SavedCount { get; private set; }

    public int FindCount { get; private set; }

    public int? FailAfter { get; set; }

    public IReadOnlyCollection<CompendiumEntry> All => _entries.Values;

    public CompendiumEntry Seed(CompendiumEntry entry) => _entries[entry.Id] = entry;

    public void Rename(string from, string to, LocalizedText name)
    {
        var former = _entries[CompendiumEntryId.From(from)];
        Seed(new CompendiumEntry(former.Id, [.. former.Layers.Select(layer => layer with { RemovedAt = layer.FirstImportedAt })]));
        Seed(new CompendiumEntry(
            CompendiumEntryId.From(to),
            [.. former.Layers.Select(layer => layer with { Name = name, Variants = [], Replaces = [former.Id] })]));
    }

    public Task<CompendiumPage> SearchAsync(CompendiumSearch search, CancellationToken cancellationToken)
    {
        var matches = Open(search.SystemId, search.Access)
            .Where(entry => search.Types.Count == 0 || search.Types.Contains(entry.Type))
            .Where(entry => search.Text is null
                            || _entries[entry.Id].Views
                                .Where(view => search.Access.IsUnlocked(entry.SystemId, view.Source, view.Kind))
                                .SelectMany(view => view.Name.Texts.Values)
                                .Any(name => name.Contains(search.Text, StringComparison.OrdinalIgnoreCase)))
            .Where(entry => (search.Facets ?? []).All(facet =>
                entry.Facets.Any(value => value.Key == facet.Key && facet.Values.Contains(value.Value))))
            .Where(entry => (search.Tags ?? []).All(entry.Tags.Contains))
            .Where(entry => search.AnyTags is not { Count: > 0 } || search.AnyTags.Any(entry.Tags.Contains))
            .OrderBy(entry => entry.NameIn(search.Locale), StringComparer.OrdinalIgnoreCase)
            .ThenBy(entry => entry.Id.Value, StringComparer.Ordinal)
            .Select(entry => _entries[entry.Id])
            .Where(entry => !search.HideUnlisted || !IsUnlisted(entry, search.Access))
            .Where(entry => !search.OnlyRollTables || HasRollTable(entry, search.Access))
            .ToArray();

        if (search.Order is { } order)
        {
            var listed = matches.Select(entry => entry.Read(search.Access)).Select(entry => new ListedEntry(
                entry.Id.Value,
                entry.Id.Type,
                entry.Tags,
                EntrySortValues.Read(entry.Rules.Data, order.SortPathsOf(entry.Id.Type)),
                entry.Name.Resolve(search.Locale, entry.OriginalLanguage).Text.ToLowerInvariant()));
            matches = [.. order.Sort(search.Types, listed).Select(id => _entries[CompendiumEntryId.From(id)])];
        }

        return Task.FromResult(new CompendiumPage([.. matches.Skip(search.Skip).Take(search.Take)], matches.Length));
    }

    public Task<CompendiumCounts> CountAsync(
        RuleSystemId systemId, SourceAccess access, string? facetType, CancellationToken cancellationToken)
    {
        var open = Open(systemId, access).ToArray();
        return Task.FromResult(new CompendiumCounts(
            open.GroupBy(entry => entry.Type).ToDictionary(
                type => type.Key,
                type => new EntryCount(type.Count(), type.Count(entry => !IsUnlisted(_entries[entry.Id], access)))),
            open.Where(entry => entry.Type == facetType).SelectMany(entry => entry.Facets).CountBy(facet => facet).ToDictionary()));
    }

    public Task<IReadOnlyList<CompendiumEntryName>> ListNamesAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CompendiumEntryName>>(
        [
            .. Open(systemId, access).Select(entry => new CompendiumEntryName(entry.Id, entry.Name, entry.OriginalLanguage) { Forms = entry.Forms }),
        ]);

    public Task<IReadOnlyList<RelatedEntry>> ListRelatedAsync(
        RuleSystemId systemId,
        SourceAccess access,
        string type,
        IReadOnlyCollection<EntryFacet> facets,
        CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RelatedEntry>>(
        [
            .. Open(systemId, access)
                .Where(entry => entry.Type == type)
                .Select(entry => new RelatedEntry(
                    entry.Id, entry.Name, entry.OriginalLanguage, [.. entry.Facets.Where(facets.Contains)]))
                .Where(entry => entry.Facets.Count > 0),
        ]);

    public Task<IReadOnlyList<CompendiumEntry>> FindByIdsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken)
    {
        FindCount++;
        return Task.FromResult<IReadOnlyList<CompendiumEntry>>(
            [.. ids.Where(_entries.ContainsKey).Select(id => _entries[id])]);
    }

    public Task<IReadOnlyList<CompendiumEntryId>> ListIdsInSeveralBooksAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CompendiumEntryId>>(
            [.. _entries.Values.Where(entry => entry.SystemId == systemId && !entry.IsRemoved).Select(entry => entry.Id)]);

    public Task<IReadOnlyDictionary<ContentPackId, IReadOnlyDictionary<string, EntryCount>>> CountByPackAndTypeAsync(
        CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<ContentPackId, IReadOnlyDictionary<string, EntryCount>>>(
            _entries.Values
                .SelectMany(entry => entry.Layers.Where(layer => layer.RemovedAt is null).Select(layer => (layer.PackId, entry.Type, layer.IsUnlisted)))
                .GroupBy(part => part.PackId)
                .ToDictionary(
                    pack => pack.Key,
                    pack => (IReadOnlyDictionary<string, EntryCount>)pack
                        .GroupBy(part => part.Type)
                        .ToDictionary(type => type.Key, type => new EntryCount(type.Count(), type.Count(part => !part.IsUnlisted)))));

    public Task<IReadOnlyList<CompendiumEntry>> ListByPackAsync(ContentPackId packId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CompendiumEntry>>([.. _entries.Values.Where(entry => entry.LayerOf(packId) is not null)]);

    public Task<IReadOnlyList<CompendiumEntry>> ListBySystemAsync(RuleSystemId systemId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CompendiumEntry>>([.. _entries.Values.Where(entry => entry.SystemId == systemId)]);

    public Task<IReadOnlyList<EntryVersion>> ListVersionsAsync(ContentPackId packId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<EntryVersion>>(
            [.. _entries.Values.Where(entry => entry.LayerOf(packId) is not null).Select(VersionOf)]);

    public Task<IReadOnlyList<EntryVersion>> FindVersionsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<EntryVersion>>([.. ids.Where(_entries.ContainsKey).Select(id => VersionOf(_entries[id]))]);

    public Task<IReadOnlyList<EntryOutline>> FindOutlinesAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken) =>
        Task.FromResult(OutlinesOf(ids.Where(_entries.ContainsKey).Select(id => _entries[id]), _ => true));

    public Task<IReadOnlyList<EntryOutline>> ListOutlinesAsync(
        RuleSystemId systemId,
        IReadOnlyCollection<ContentPackId> packs,
        IReadOnlyCollection<ContentPackId> except,
        CancellationToken cancellationToken) =>
        Task.FromResult(OutlinesOf(
            _entries.Values.Where(entry => entry.SystemId == systemId),
            layer => (layer.Origin == PackOrigin.Plugin || packs.Contains(layer.PackId)) && !except.Contains(layer.PackId)));

    public Task<IReadOnlyList<InstalledEntry>> ListInstalledAsync(
        RuleSystemId systemId, IReadOnlyCollection<ContentPackId> except, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<InstalledEntry>>(
        [
            .. _entries.Values.Where(entry => entry.SystemId == systemId).SelectMany(
                entry => entry.Layers.Where(layer => !layer.IsRemoved && !except.Contains(layer.PackId)),
                (entry, layer) => new InstalledEntry(entry.Id, layer.PackId, layer.Replaces, layer.Rules.RollTable)),
        ]);

    public Task<IReadOnlyList<EntryFacetData>> ListFacetDataAsync(
        RuleSystemId systemId, IReadOnlyCollection<string> types, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<EntryFacetData>>(
        [
            .. _entries.Values
                .Where(entry => entry.SystemId == systemId
                    && (types.Contains(entry.Type) || entry.Layers.Any(layer => layer.Facets.Count > 0)))
                .Select(entry => new EntryFacetData(
                    entry.Id, [.. entry.Layers.Select(layer => new LayerFacetData(layer.PackId, layer.Facets, layer.Rules.Data))])),
        ]);

    public Task RefreshSortValuesAsync(RuleSystemId systemId, CancellationToken cancellationToken) => Task.CompletedTask;

    public Task<IReadOnlyList<CompendiumEntry>> ListWithRemovedLayersAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CompendiumEntry>>([.. _entries.Values.Where(entry => entry.Layers.Any(layer => layer.IsRemoved))]);

    public Task<IReadOnlyList<CompendiumEntry>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CompendiumEntry>>([.. _entries.Values.Where(entry => entry.Layers.Any(layer => layer.Image?.ImageId == imageId))]);

    public Task<CompendiumReplacements> ListReplacementsAsync(
        RuleSystemId systemId, IReadOnlyCollection<CompendiumEntryId> alsoReplaced, CancellationToken cancellationToken)
    {
        var entries = _entries.Values.Where(entry => entry.SystemId == systemId).ToArray();
        ReplacementClaim[] claims =
        [
            .. entries.SelectMany(entry => entry.ReplacementClaims),
            .. Replacements.All.Where(claim => claim.Replaces.SystemId == systemId),
        ];
        var named = claims.SelectMany(claim => new[] { claim.By, claim.Replaces }).Concat(alsoReplaced).ToHashSet();
        return Task.FromResult(new CompendiumReplacements(
            claims, entries.Where(entry => !entry.IsRemoved && named.Contains(entry.Id)).Select(entry => entry.Id).ToHashSet()));
    }

    public Task SaveAsync(IReadOnlyCollection<CompendiumEntry> entries, CancellationToken cancellationToken)
    {
        foreach (var (index, entry) in entries.Index())
        {
            if (index == FailAfter)
            {
                throw new InvalidOperationException("The save stopped.");
            }

            _entries[entry.Id] = entry;
            SavedCount++;
        }

        return Task.CompletedTask;
    }

    public Task<bool> ExistsAsync(CompendiumEntryId id, CancellationToken cancellationToken) =>
        Task.FromResult(_entries.ContainsKey(id));

    public Task DeleteAsync(CompendiumEntryId id, CancellationToken cancellationToken)
    {
        _entries.Remove(id);
        return Task.CompletedTask;
    }

    public Task RestoreMissingLayersAsync(
        CompendiumEntryId id, IReadOnlyCollection<EntryLayer> layers, CancellationToken cancellationToken)
    {
        var stored = _entries.GetValueOrDefault(id);
        EntryLayer[] missing = [.. layers.Where(layer => stored?.LayerOf(layer.PackId) is null)];
        if (missing.Length > 0)
        {
            _entries[id] = new CompendiumEntry(id, [.. stored?.Layers ?? [], .. missing]);
        }

        return Task.CompletedTask;
    }

    private static EntryVersion VersionOf(CompendiumEntry entry) => new(entry.Id, [.. entry.Layers.Select(LayerVersion.Of)]);

    private static IReadOnlyList<EntryOutline> OutlinesOf(IEnumerable<CompendiumEntry> entries, Func<EntryLayer, bool> isWanted) =>
    [
        .. entries
            .Select(entry => (entry.Id, Layers: entry.Layers.Where(isWanted).Select(WithoutTexts).ToArray()))
            .Where(entry => entry.Layers.Length > 0)
            .Select(entry => new EntryOutline(new CompendiumEntry(entry.Id, entry.Layers))),
    ];

    private static EntryLayer WithoutTexts(EntryLayer layer) =>
        layer with
        {
            Description = LanguagesOf(layer.Description),
            Summary = LanguagesOf(layer.Summary),
            Variants =
            [
                .. layer.Variants.Select(variant => variant with
                {
                    Description = LanguagesOf(variant.Description)!, Summary = LanguagesOf(variant.Summary),
                }),
            ],
        };

    private static LocalizedText? LanguagesOf(LocalizedText? text) =>
        text is null ? null : new LocalizedText(text.Texts.ToDictionary(item => item.Key, _ => EntryOutline.TextPlaceholder));

    private static bool HasRollTable(CompendiumEntry entry, SourceAccess access) =>
        access.Choose(entry.SystemId, entry.Views, view => (view.Source, view.Kind))!.Layer.Rules.RollTable is not null;

    private static bool IsUnlisted(CompendiumEntry entry, SourceAccess access) =>
        access.Choose(entry.SystemId, entry.Views, view => (view.Source, view.Kind))!.Layer.IsUnlisted;

    private IEnumerable<EntryReading> Open(RuleSystemId systemId, SourceAccess access) =>
        _entries.Values
            .Where(entry => entry.SystemId == systemId && !entry.IsRemoved)
            .Select(entry => entry.Read(access))
            .Where(entry => !entry.Restricted);
}
