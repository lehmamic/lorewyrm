using DmTool.Application.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.RulePlugins;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class EntrySortValueRefresh(IMongoDatabase database, MongoRulePluginRepository plugins)
{
    private const int BatchSize = 500;

    private static readonly FilterDefinitionBuilder<CompendiumEntryDocument> Filter = Builders<CompendiumEntryDocument>.Filter;
    private static readonly FilterDefinitionBuilder<EntryViewDocument> ViewFilter = Builders<EntryViewDocument>.Filter;

    private readonly IMongoCollection<CompendiumEntryDocument> _entries =
        database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);

    public async Task RunAsync(RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var ofSystem = Filter.Eq(entry => entry.SystemId, systemId.Value);
        var paths = EntryListOrder.SortPathsByType(await plugins.ListBySystemAsync(systemId, cancellationToken));
        foreach (var (type, declared) in paths)
        {
            await RefreshAsync(ofSystem & Filter.Eq(entry => entry.Type, type), declared, cancellationToken);
        }

        await RefreshAsync(ofSystem & Filter.Nin(entry => entry.Type, paths.Keys), [], cancellationToken);
    }

    private async Task RefreshAsync(
        FilterDefinition<CompendiumEntryDocument> entries, IReadOnlyList<string> paths, CancellationToken cancellationToken)
    {
        using var cursor = await _entries
            .Find(entries & Filter.ElemMatch(entry => entry.SearchViews, HasOtherPathsThan(paths)), new FindOptions { BatchSize = BatchSize })
            .Project(entry => new ReadEntry(
                entry.Id,
                entry.Layers!.Select(layer => new ReadLayer(layer.PackId, layer.ContentHash, layer.Data)).ToList(),
                entry.SearchViews!.Select(view => new ReadView(view.PackId, view.Source, view.CompletedData)).ToList()))
            .ToCursorAsync(cancellationToken);
        while (await cursor.MoveNextAsync(cancellationToken))
        {
            UpdateOneModel<CompendiumEntryDocument>[] updates =
                [.. cursor.Current.Select(entry => new UpdateOneModel<CompendiumEntryDocument>(IsStill(entry), ValuesOf(entry, paths)))];
            if (updates.Length > 0)
            {
                await _entries.BulkWriteAsync(updates, new BulkWriteOptions { IsOrdered = false }, cancellationToken);
            }
        }
    }

    private static FilterDefinition<EntryViewDocument> HasOtherPathsThan(IReadOnlyList<string> paths) =>
        ViewFilter.Or(
        [
            ViewFilter.ElemMatch(view => view.SortValues, value => !paths.Contains(value.Path)),
            .. paths.Select(path => ViewFilter.Not(ViewFilter.ElemMatch(view => view.SortValues, value => value.Path == path))),
        ]);

    // An entry that was saved since it was read already has the values of its new data.
    private static FilterDefinition<CompendiumEntryDocument> IsStill(ReadEntry read) =>
        Filter.And(
        [
            Filter.Eq(entry => entry.Id, read.Id),
            Filter.Size(entry => entry.Layers, read.Layers.Count),
            Filter.Size(entry => entry.SearchViews, read.Views.Count),
            .. read.Layers.Select((layer, index) => Filter.Where(entry =>
                entry.Layers![index].PackId == layer.PackId && entry.Layers[index].ContentHash == layer.ContentHash)),
            .. read.Views.Select((view, index) => Filter.Where(entry =>
                entry.SearchViews![index].PackId == view.PackId
                && entry.SearchViews[index].Source == view.Source
                && entry.SearchViews[index].CompletedData == view.CompletedData)),
        ]);

    private static UpdateDefinition<CompendiumEntryDocument> ValuesOf(ReadEntry read, IReadOnlyList<string> paths)
    {
        var update = Builders<CompendiumEntryDocument>.Update;
        var dataOf = read.Layers.ToDictionary(layer => layer.PackId, layer => layer.Data, StringComparer.Ordinal);
        return update.Combine(read.Views.Select((view, index) =>
            EntrySortValueDocument.ListOf(view.CompletedData ?? dataOf[view.PackId], paths) is { } values
                ? update.Set(entry => entry.SearchViews![index].SortValues, values)
                : update.Unset(entry => entry.SearchViews![index].SortValues)));
    }

    private sealed record ReadEntry(string Id, List<ReadLayer> Layers, List<ReadView> Views);

    private sealed record ReadLayer(string PackId, string ContentHash, string? Data);

    private sealed record ReadView(string PackId, string Source, string? CompletedData);
}
