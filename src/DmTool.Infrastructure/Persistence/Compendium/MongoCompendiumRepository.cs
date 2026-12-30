using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.RulePlugins;
using MongoDB.Bson;
using MongoDB.Driver;
using MongoDB.Driver.Linq;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class MongoCompendiumRepository(
    IMongoDatabase database, CompendiumEntryCache cache, MongoRulePluginRepository plugins) : ICompendiumRepository
{
    private const int WriteBatchSize = 500;

    private readonly IMongoCollection<CompendiumEntryDocument> _entries =
        database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);

    private readonly IMongoCollection<EntryReplacementClaimDocument> _claims =
        database.GetCollection<EntryReplacementClaimDocument>(EntryReplacementClaimDocument.CollectionName);

    public async Task<CompendiumPage> SearchAsync(CompendiumSearch search, CancellationToken cancellationToken)
    {
        var (ids, total) = await FindIdsAsync(search, cancellationToken);
        return PageOf(ids, total, await FindByIdsAsync(ids, cancellationToken));
    }

    public static CompendiumPage PageOf(IReadOnlyList<CompendiumEntryId> ids, int total, IReadOnlyList<CompendiumEntry> entries)
    {
        var found = entries.ToDictionary(entry => entry.Id);
        return new CompendiumPage([.. ids.Where(found.ContainsKey).Select(id => found[id])], total);
    }

    public async Task<(IReadOnlyList<CompendiumEntryId> Ids, int Total)> FindIdsAsync(
        CompendiumSearch search, CancellationToken cancellationToken)
    {
        var system = search.SystemId.Value;
        var books = search.Access.OpenSourcesOf(search.SystemId).ToArray();
        var entries = _entries.AsQueryable().Where(entry => entry.SystemId == system);

        if (search.Types.Count > 0)
        {
            var types = search.Types.ToArray();
            entries = entries.Where(entry => types.Contains(entry.Type));
        }

        string[][] facets =
        [
            .. (search.Facets ?? []).Select(facet => facet.Values
                .Select(value => CompendiumEntryDocument.FacetValue(new EntryFacet(facet.Key, value)))
                .ToArray()),
        ];
        foreach (var values in facets)
        {
            // Any layer may match here, so that the index narrows the entries before the shown layer decides.
            entries = entries.Where(entry => entry.SearchViews!.Any(view => view.FacetValues.Any(value => values.Contains(value))));
        }

        if (search.Text is { } text)
        {
            var normalized = SearchableText.Normalize(text);
            entries = entries.Where(entry => entry.SearchViews!.Any(view =>
                (view.Kind == SourceKind.Srd || books.Contains(view.Source)) && view.SearchText.Contains(normalized)));
        }
        else
        {
            entries = entries.Where(entry => entry.SearchViews!.Any(view =>
                view.Kind == SourceKind.Srd || books.Contains(view.Source)));
        }

        var tiers = search.Access.OpenTiersOf(search.SystemId).Select(tier => tier.ToArray()).ToArray();
        var shown = tiers.Length < 2
            ? entries.Select(entry => new ShownEntry(
                entry.Id,
                entry.SearchViews!.First(view => view.Kind == SourceKind.Srd || books.Contains(view.Source))))
            : entries.Select(entry => new ShownEntry(
                entry.Id,
                tiers
                    .SelectMany(tier => entry.SearchViews!.Where(view => view.Kind == SourceKind.Book && tier.Contains(view.Source)))
                    .Concat(entry.SearchViews!.Where(view => view.Kind == SourceKind.Srd))
                    .First()));

        foreach (var values in facets)
        {
            shown = shown.Where(entry => entry.View.FacetValues.Any(value => values.Contains(value)));
        }

        foreach (var tag in search.Tags ?? [])
        {
            shown = shown.Where(entry => entry.View.Tags.Contains(tag));
        }

        if (search.AnyTags is { Count: > 0 })
        {
            var anyTags = search.AnyTags.ToArray();
            shown = shown.Where(entry => entry.View.Tags.Any(tag => anyTags.Contains(tag)));
        }

        if (search.OnlyRollTables)
        {
            shown = shown.Where(entry => entry.View.HasRollTable);
        }

        if (search.HideUnlisted)
        {
            shown = shown.Where(entry => !entry.View.IsUnlisted);
        }

        var language = SearchableText.Language(search.Locale);
        List<string> ids;
        int total;
        if (search.Order is { } order)
        {
            var matches = await shown
                .Select(entry => new
                {
                    entry.Id,
                    entry.View.PackId,
                    entry.View.Source,
                    entry.View.Tags,
                    entry.View.SortNames,
                    entry.View.SortValues,
                })
                .ToListAsync(cancellationToken);
            var sortValues = matches.ToDictionary(
                match => match.Id,
                IReadOnlyDictionary<string, double> (match) =>
                    (match.SortValues ?? []).ToDictionary(value => value.Path, value => value.Value, StringComparer.Ordinal),
                StringComparer.Ordinal);

            // Why: a server of a former release writes no sort values, and those of a new plugin follow after its installation.
            var outdated = matches
                .Where(match => !order.SortPathsOf(CompendiumEntryId.From(match.Id).Type).All(sortValues[match.Id].ContainsKey))
                .Select(match => (match.Id, match.PackId, match.Source))
                .ToArray();
            if (outdated.Length > 0)
            {
                var data = await LoadDataAsync(outdated, cancellationToken);
                foreach (var (id, _, _) in outdated)
                {
                    sortValues[id] = EntrySortValues.Read(
                        data.GetValueOrDefault(id), order.SortPathsOf(CompendiumEntryId.From(id).Type));
                }
            }

            total = matches.Count;
            ids =
            [
                .. order.Sort(
                        search.Types,
                        matches.Select(match => new ListedEntry(
                            match.Id,
                            CompendiumEntryId.From(match.Id).Type,
                            match.Tags,
                            sortValues[match.Id],
                            match.SortNames.GetValueOrDefault(language, string.Empty))))
                    .Skip(search.Skip)
                    .Take(search.Take),
            ];
        }
        else
        {
            total = await shown.CountAsync(cancellationToken);
            ids = await shown
                .OrderBy(entry => entry.View.SortNames[language])
                .ThenBy(entry => entry.Id)
                .Skip(search.Skip)
                .Take(search.Take)
                .Select(entry => entry.Id)
                .ToListAsync(cancellationToken);
        }

        return ([.. ids.Select(CompendiumEntryId.From)], total);
    }

    public async Task<CompendiumCounts> CountAsync(
        RuleSystemId systemId, SourceAccess access, string? facetType, CancellationToken cancellationToken)
    {
        var entries = (await _entries.Find(OpenIn(systemId, access))
                .Project(entry => new
                {
                    entry.Type,
                    Views = entry.SearchViews!.Select(view => new { view.Source, view.Kind, view.FacetValues, view.IsUnlisted }),
                })
                .ToListAsync(cancellationToken))
            .Select(entry => (entry.Type, View: access.Choose(systemId, entry.Views, view => (view.Source, view.Kind))!))
            .ToArray();

        return new CompendiumCounts(
            entries.GroupBy(entry => entry.Type).ToDictionary(
                type => type.Key,
                type => new EntryCount(type.Count(), type.Count(entry => !entry.View.IsUnlisted)),
                StringComparer.Ordinal),
            entries.Where(entry => entry.Type == facetType)
                .SelectMany(entry => entry.View.FacetValues)
                .CountBy(value => value)
                .ToDictionary(count => CompendiumEntryDocument.ToFacet(count.Key), count => count.Value));
    }

    public async Task<IReadOnlyList<CompendiumEntryName>> ListNamesAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken)
    {
        var books = access.OpenSourcesOf(systemId).ToArray();
        var entries = await _entries.Find(OpenIn(systemId, access))
            .Project(entry => new
            {
                entry.Id,
                Views = entry.SearchViews!
                    .Where(view => view.Kind == SourceKind.Srd || books.Contains(view.Source))
                    .Select(view => new { view.Source, view.Kind, view.Name, view.OriginalLanguage, view.WordForms, view.ListForms }),
            })
            .ToListAsync(cancellationToken);

        return
        [
            .. entries
                .Select(entry => (entry.Id, View: access.Choose(systemId, entry.Views, view => (view.Source, view.Kind))!))
                .Select(entry => new CompendiumEntryName(
                    CompendiumEntryId.From(entry.Id), LocalizedTexts.FromDocument(entry.View.Name)!, entry.View.OriginalLanguage)
                {
                    Forms = EntryFormsDocuments.FromDocument(entry.View.WordForms, entry.View.ListForms),
                }),
        ];
    }

    public async Task<IReadOnlyList<RelatedEntry>> ListRelatedAsync(
        RuleSystemId systemId,
        SourceAccess access,
        string type,
        IReadOnlyCollection<EntryFacet> facets,
        CancellationToken cancellationToken)
    {
        if (facets.Count == 0)
        {
            return [];
        }

        var values = facets.Select(CompendiumEntryDocument.FacetValue).ToArray();
        var filter = OpenIn(systemId, access) & Builders<CompendiumEntryDocument>.Filter.Where(entry =>
            entry.Type == type && entry.SearchViews!.Any(view => view.FacetValues.Any(value => values.Contains(value))));
        var entries = await _entries.Find(filter)
            .Project(entry => new
            {
                entry.Id,
                Views = entry.SearchViews!.Select(view => new { view.Source, view.Kind, view.Name, view.OriginalLanguage, view.FacetValues }),
            })
            .ToListAsync(cancellationToken);

        return
        [
            .. entries
                .Select(entry => (entry.Id, View: access.Choose(systemId, entry.Views, view => (view.Source, view.Kind))!))
                .Select(entry => new RelatedEntry(
                    CompendiumEntryId.From(entry.Id),
                    LocalizedTexts.FromDocument(entry.View.Name)!,
                    entry.View.OriginalLanguage,
                    [.. entry.View.FacetValues.Where(values.Contains).Select(CompendiumEntryDocument.ToFacet)]))
                .Where(entry => entry.Facets.Count > 0),
        ];
    }

    public async Task<IReadOnlyList<CompendiumEntry>> FindByIdsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var kept = ids.Distinct().Select(cache.Find).OfType<CompendiumEntry>().ToDictionary(entry => entry.Id);
        if (kept.Count == 0)
        {
            return await LoadAsync(ids, cancellationToken);
        }

        var versions = await FindVersionsAsync(ids, cancellationToken);
        var current = versions.ToLookup(version => kept.TryGetValue(version.Id, out var entry) && version.IsOf(entry), version => version.Id);
        return
        [
            .. current[true].Select(id => kept[id]),
            .. current[false].Any() ? await LoadAsync([.. current[false]], cancellationToken) : [],
        ];
    }

    public async Task<IReadOnlyList<CompendiumEntryId>> ListIdsInSeveralBooksAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken)
    {
        var system = systemId.Value;
        var books = access.OpenSourcesOf(systemId).ToArray();
        var entries = await _entries.Find(entry =>
                entry.SystemId == system
                && entry.SearchViews!.Count > 1
                && entry.SearchViews.Any(view => view.Kind == SourceKind.Book && books.Contains(view.Source)))
            .Project(entry => new
            {
                entry.Id,
                Views = entry.SearchViews!.Select(view => new { view.PackId, view.Source, view.Kind }),
            })
            .ToListAsync(cancellationToken);

        return
        [
            .. entries
                .Where(entry =>
                {
                    var open = entry.Views.Where(view => view.Kind == SourceKind.Book && books.Contains(view.Source)).ToArray();
                    return open.DistinctBy(view => view.Source).Skip(1).Any() && open.DistinctBy(view => view.PackId).Skip(1).Any();
                })
                .Select(entry => CompendiumEntryId.From(entry.Id)),
        ];
    }

    public async Task<IReadOnlyDictionary<ContentPackId, IReadOnlyDictionary<string, EntryCount>>> CountByPackAndTypeAsync(
        CancellationToken cancellationToken)
    {
        var layered = await _entries.AsQueryable()
            .Where(entry => entry.Layers != null)
            .SelectMany(
                entry => entry.Layers!.Where(layer => layer.RemovedAt == null),
                (entry, layer) => new { layer.PackId, entry.Type, layer.IsUnlisted })
            .GroupBy(part => new { part.PackId, part.Type })
            .Select(group => new { group.Key, Count = group.Count(), Unlisted = group.Count(part => part.IsUnlisted) })
            .ToListAsync(cancellationToken);
        // Why: an old server wrote one entry per pack without layers.
        var unlayered = await _entries.AsQueryable()
            .Where(entry => entry.Layers == null && entry.RemovedAt == null)
            .GroupBy(entry => new { entry.PackId, entry.Type })
            .Select(group => new { group.Key, Count = group.Count(), Unlisted = 0 })
            .ToListAsync(cancellationToken);

        return layered.Concat(unlayered)
            .GroupBy(count => count.Key.PackId, StringComparer.Ordinal)
            .ToDictionary(
                pack => ContentPackId.From(pack.Key),
                pack => (IReadOnlyDictionary<string, EntryCount>)pack
                    .GroupBy(count => count.Key.Type, StringComparer.Ordinal)
                    .ToDictionary(
                        type => type.Key,
                        type => new EntryCount(type.Sum(count => count.Count), type.Sum(count => count.Count - count.Unlisted)),
                        StringComparer.Ordinal));
    }

    public async Task<IReadOnlyList<CompendiumEntry>> ListByPackAsync(ContentPackId packId, CancellationToken cancellationToken)
    {
        var documents = await _entries.Find(OfPack(packId)).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToEntry())];
    }

    public async Task<IReadOnlyList<CompendiumEntry>> ListBySystemAsync(RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var system = systemId.Value;
        var documents = await _entries.Find(entry => entry.SystemId == system).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToEntry())];
    }

    public Task<IReadOnlyList<EntryVersion>> ListVersionsAsync(ContentPackId packId, CancellationToken cancellationToken) =>
        ReadVersionsAsync(OfPack(packId), cancellationToken);

    public async Task<IReadOnlyList<EntryVersion>> FindVersionsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken) =>
        ids.Count == 0 ? [] : await ReadVersionsAsync(WithIds(ids), cancellationToken);

    public async Task<IReadOnlyList<EntryOutline>> FindOutlinesAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken) =>
        ids.Count == 0 ? [] : await ReadOutlinesAsync(WithIds(ids), LayerProjection.Outlines(), cancellationToken);

    public Task<IReadOnlyList<EntryOutline>> ListOutlinesAsync(
        RuleSystemId systemId,
        IReadOnlyCollection<ContentPackId> packs,
        IReadOnlyCollection<ContentPackId> except,
        CancellationToken cancellationToken)
    {
        var system = systemId.Value;
        var wanted = packs.Select(pack => pack.Value).ToArray();
        var unwanted = except.Select(pack => pack.Value).ToArray();
        return ReadOutlinesAsync(
            Builders<CompendiumEntryDocument>.Filter.Where(entry =>
                entry.SystemId == system
                && (entry.Layers!.Any(layer =>
                        (layer.Origin == PackOrigin.Plugin || wanted.Contains(layer.PackId)) && !unwanted.Contains(layer.PackId))
                    || (entry.Layers == null && wanted.Contains(entry.PackId) && !unwanted.Contains(entry.PackId)))),
            LayerProjection.Outlines(LayerProjection.IsOfPluginOr(wanted, unwanted)),
            cancellationToken);
    }

    public async Task<IReadOnlyList<InstalledEntry>> ListInstalledAsync(
        RuleSystemId systemId, IReadOnlyCollection<ContentPackId> except, CancellationToken cancellationToken)
    {
        var system = systemId.Value;
        var unwanted = except.Select(pack => pack.Value).ToHashSet(StringComparer.Ordinal);
        var documents = await ReadLayersAsync<LayerLinksDocument>(
            Builders<CompendiumEntryDocument>.Filter.Where(entry => entry.SystemId == system), LayerProjection.Links, cancellationToken);
        return
        [
            .. documents.SelectMany(
                document => document.Layers.Where(layer => !layer.IsRemoved && !unwanted.Contains(layer.PackId)),
                (document, layer) => new InstalledEntry(
                    CompendiumEntryId.From(document.Id), ContentPackId.From(layer.PackId), layer.ReplacedIds, layer.RollTable)),
        ];
    }

    public async Task<IReadOnlyList<EntryFacetData>> ListFacetDataAsync(
        RuleSystemId systemId, IReadOnlyCollection<string> types, CancellationToken cancellationToken)
    {
        var filter = Builders<CompendiumEntryDocument>.Filter;
        var documents = await ReadLayersAsync<LayerFacetDataDocument>(
            filter.Eq(entry => entry.SystemId, systemId.Value)
            & (filter.In(entry => entry.Type, types) | filter.Exists("layers.facetValues.0") | filter.Exists("facetValues.0")),
            LayerProjection.FacetData,
            cancellationToken);
        return
        [
            .. documents.Select(document => new EntryFacetData(
                CompendiumEntryId.From(document.Id), [.. document.Layers.Select(layer => layer.ToFacetData())])),
        ];
    }

    public Task RefreshSortValuesAsync(RuleSystemId systemId, CancellationToken cancellationToken) =>
        new EntrySortValueRefresh(database, plugins).RunAsync(systemId, cancellationToken);

    public async Task<IReadOnlyList<CompendiumEntry>> ListWithRemovedLayersAsync(CancellationToken cancellationToken)
    {
        var documents = await _entries.Find(entry =>
                entry.Layers!.Any(layer => layer.RemovedAt != null || layer.RetiredAt != null)
                || (entry.Layers == null && entry.RemovedAt != null))
            .ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToEntry())];
    }

    public async Task<IReadOnlyList<CompendiumEntry>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken)
    {
        var image = imageId.Value;
        var documents = await _entries.Find(entry =>
                entry.Layers!.Any(layer => layer.Image!.ImageId == image)
                || (entry.Layers == null && entry.ImageId == image))
            .ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToEntry())];
    }

    public async Task<CompendiumReplacements> ListReplacementsAsync(
        RuleSystemId systemId, IReadOnlyCollection<CompendiumEntryId> alsoReplaced, CancellationToken cancellationToken)
    {
        var system = systemId.Value;
        var filter = Builders<CompendiumEntryDocument>.Filter;
        var claiming = await ReadLayersAsync<LayerLinksDocument>(
            filter.Eq(entry => entry.SystemId, system) & filter.Exists("layers.replaces"), LayerProjection.Links, cancellationToken);
        var stored = await _claims.Find(claim => claim.SystemId == system).ToListAsync(cancellationToken);
        ReplacementClaim[] claims =
        [
            .. claiming.SelectMany(entry => entry.Layers.SelectMany(layer => layer.ReplacedIds.Select(replaced =>
                new ReplacementClaim(CompendiumEntryId.From(entry.Id), replaced, !layer.IsRemoved)))),
            .. stored.Select(claim => new ReplacementClaim(
                CompendiumEntryId.From(claim.By), CompendiumEntryId.From(claim.Replaces), IsActive: false, claim.IsChosen)),
        ];
        string[] named =
        [
            .. claims.SelectMany(claim => new[] { claim.By, claim.Replaces }).Concat(alsoReplaced).Select(id => id.Value).Distinct(),
        ];
        var active = named.Length == 0
            ? []
            : await _entries.Find(entry =>
                    named.Contains(entry.Id)
                    && (entry.Layers!.Any(layer => layer.RemovedAt == null && layer.RetiredAt == null)
                        || (entry.Layers == null && entry.RemovedAt == null)))
                .Project(entry => entry.Id)
                .ToListAsync(cancellationToken);

        return new CompendiumReplacements(claims, active.Select(CompendiumEntryId.From).ToHashSet());
    }

    public async Task SaveAsync(IReadOnlyCollection<CompendiumEntry> entries, CancellationToken cancellationToken)
    {
        var paths = new Dictionary<RuleSystemId, IReadOnlyDictionary<string, IReadOnlyList<string>>>();
        foreach (var systemId in entries.Select(entry => entry.SystemId).Distinct())
        {
            paths[systemId] = EntryListOrder.SortPathsByType(await plugins.ListBySystemAsync(systemId, cancellationToken));
        }

        var documents = entries.Select(entry =>
            CompendiumEntryDocument.From(entry, paths[entry.SystemId].GetValueOrDefault(entry.Type, [])));
        foreach (var batch in documents.Chunk(WriteBatchSize))
        {
            await _entries.BulkWriteAsync(
                batch.Select(document => new ReplaceOneModel<CompendiumEntryDocument>(
                    Builders<CompendiumEntryDocument>.Filter.Where(entry => entry.Id == document.Id), document)
                {
                    IsUpsert = true,
                }),
                new BulkWriteOptions { IsOrdered = false },
                cancellationToken);
        }
    }

    public Task<bool> ExistsAsync(CompendiumEntryId id, CancellationToken cancellationToken)
    {
        var value = id.Value;
        return _entries.Find(entry => entry.Id == value).AnyAsync(cancellationToken);
    }

    public Task DeleteAsync(CompendiumEntryId id, CancellationToken cancellationToken)
    {
        var value = id.Value;
        return _entries.DeleteOneAsync(entry => entry.Id == value, cancellationToken);
    }

    public async Task RestoreMissingLayersAsync(
        CompendiumEntryId id, IReadOnlyCollection<EntryLayer> layers, CancellationToken cancellationToken)
    {
        var stored = (await FindByIdsAsync([id], cancellationToken)).SingleOrDefault();
        EntryLayer[] missing = [.. layers.Where(layer => stored?.LayerOf(layer.PackId) is null)];
        if (missing.Length > 0)
        {
            await SaveAsync([new CompendiumEntry(id, [.. stored?.Layers ?? [], .. missing])], cancellationToken);
        }
    }

    private static FilterDefinition<CompendiumEntryDocument> OfPack(ContentPackId packId)
    {
        var pack = packId.Value;
        return Builders<CompendiumEntryDocument>.Filter.Where(entry =>
            entry.Layers!.Any(layer => layer.PackId == pack) || (entry.Layers == null && entry.PackId == pack));
    }

    private static FilterDefinition<CompendiumEntryDocument> WithIds(IEnumerable<CompendiumEntryId> ids) =>
        Builders<CompendiumEntryDocument>.Filter.In(entry => entry.Id, ids.Select(id => id.Value));

    private async Task<IReadOnlyList<CompendiumEntry>> LoadAsync(
        IEnumerable<CompendiumEntryId> ids, CancellationToken cancellationToken)
    {
        var documents = await _entries.Find(WithIds(ids)).ToListAsync(cancellationToken);
        CompendiumEntry[] entries = [.. documents.Select(document => document.ToEntry())];
        foreach (var entry in entries)
        {
            cache.Keep(entry);
        }

        return entries;
    }

    private async Task<IReadOnlyList<EntryVersion>> ReadVersionsAsync(
        FilterDefinition<CompendiumEntryDocument> filter, CancellationToken cancellationToken)
    {
        var documents = await ReadLayersAsync<LayerVersionDocument>(filter, LayerProjection.Versions, cancellationToken);
        return
        [
            .. documents.Select(document => new EntryVersion(
                CompendiumEntryId.From(document.Id), [.. document.Layers.Select(layer => layer.ToVersion())])),
        ];
    }

    private async Task<IReadOnlyList<EntryOutline>> ReadOutlinesAsync(
        FilterDefinition<CompendiumEntryDocument> filter, BsonDocument projection, CancellationToken cancellationToken)
    {
        var documents = await ReadLayersAsync<EntryLayerDocument>(filter, projection, cancellationToken);
        return
        [
            .. documents.Select(document => new EntryOutline(new CompendiumEntry(
                CompendiumEntryId.From(document.Id), [.. document.Layers.Select(layer => layer.ToLayer())]))),
        ];
    }

    private Task<List<LayersDocument<TLayer>>> ReadLayersAsync<TLayer>(
        FilterDefinition<CompendiumEntryDocument> filter, BsonDocument projection, CancellationToken cancellationToken) =>
        _entries.Find(filter).Project<LayersDocument<TLayer>>(projection).ToListAsync(cancellationToken);

    private async Task<Dictionary<string, string?>> LoadDataAsync(
        IReadOnlyList<(string Id, string PackId, string Source)> shown, CancellationToken cancellationToken)
    {
        var ids = shown.Select(entry => entry.Id).ToArray();
        var views = shown.ToDictionary(entry => entry.Id, StringComparer.Ordinal);
        var entries = await _entries.Find(entry => ids.Contains(entry.Id))
            .Project(entry => new
            {
                entry.Id,
                Layers = entry.Layers!.Select(layer => new { layer.PackId, layer.Data }),
                Completed = entry.SearchViews!.Select(view => new { view.PackId, view.Source, view.CompletedData }),
            })
            .ToListAsync(cancellationToken);

        return entries.ToDictionary(
            entry => entry.Id,
            entry =>
            {
                var (_, pack, source) = views[entry.Id];
                return entry.Completed.FirstOrDefault(view => view.PackId == pack && view.Source == source)?.CompletedData
                    ?? entry.Layers.FirstOrDefault(layer => layer.PackId == pack)?.Data;
            },
            StringComparer.Ordinal);
    }

    private static FilterDefinition<CompendiumEntryDocument> OpenIn(RuleSystemId systemId, SourceAccess access)
    {
        var system = systemId.Value;
        var books = access.OpenSourcesOf(systemId).ToArray();
        return Builders<CompendiumEntryDocument>.Filter.Where(entry =>
            entry.SystemId == system
            && entry.SearchViews!.Any(view => view.Kind == SourceKind.Srd || books.Contains(view.Source)));
    }

    private sealed record ShownEntry(string Id, EntryViewDocument View);
}
