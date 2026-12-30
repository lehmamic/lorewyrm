using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.Compendium;

namespace DmTool.Infrastructure.Persistence.RulesContent;

internal sealed class CachedCompendiumRepository(MongoCompendiumRepository stored, RulesContentCache cache) : ICompendiumRepository
{
    public async Task<CompendiumPage> SearchAsync(CompendiumSearch search, CancellationToken cancellationToken)
    {
        var (ids, total) = await FindPageAsync(search, cancellationToken);
        return MongoCompendiumRepository.PageOf(ids, total, await FindByIdsAsync(ids, cancellationToken));
    }

    public Task<CompendiumCounts> CountAsync(
        RuleSystemId systemId, SourceAccess access, string? facetType, CancellationToken cancellationToken) =>
        cache.GetAsync(
            ContentKey.Of("counts", systemId.Value, ContentKey.Books(access, systemId), facetType),
            token => stored.CountAsync(systemId, access, facetType, token),
            cancellationToken);

    public Task<IReadOnlyList<CompendiumEntryName>> ListNamesAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken) =>
        cache.GetAsync(
            ContentKey.Of("names", systemId.Value, ContentKey.Books(access, systemId)),
            token => stored.ListNamesAsync(systemId, access, token),
            cancellationToken,
            isLarge: true);

    public Task<IReadOnlyList<RelatedEntry>> ListRelatedAsync(
        RuleSystemId systemId,
        SourceAccess access,
        string type,
        IReadOnlyCollection<EntryFacet> facets,
        CancellationToken cancellationToken) =>
        cache.GetAsync(
            ContentKey.Of("related", systemId.Value, ContentKey.Books(access, systemId), type, facets),
            token => stored.ListRelatedAsync(systemId, access, type, facets, token),
            cancellationToken);

    public Task<IReadOnlyList<CompendiumEntryId>> ListIdsInSeveralBooksAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken) =>
        cache.GetAsync(
            ContentKey.Of("severalBooks", systemId.Value, ContentKey.Books(access, systemId)),
            token => stored.ListIdsInSeveralBooksAsync(systemId, access, token),
            cancellationToken);

    public Task<IReadOnlyList<CompendiumEntry>> FindByIdsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken) =>
        cache.FindEntriesAsync(ids, stored.FindByIdsAsync, cancellationToken);

    public Task<CompendiumReplacements> ListReplacementsAsync(
        RuleSystemId systemId, IReadOnlyCollection<CompendiumEntryId> alsoReplaced, CancellationToken cancellationToken) =>
        cache.GetAsync(
            ContentKey.Of("replacements", systemId.Value, alsoReplaced.Select(id => id.Value).Order(StringComparer.Ordinal)),
            token => stored.ListReplacementsAsync(systemId, alsoReplaced, token),
            cancellationToken);

    public Task<IReadOnlyDictionary<ContentPackId, IReadOnlyDictionary<string, EntryCount>>> CountByPackAndTypeAsync(
        CancellationToken cancellationToken) =>
        stored.CountByPackAndTypeAsync(cancellationToken);

    public Task<IReadOnlyList<CompendiumEntry>> ListByPackAsync(ContentPackId packId, CancellationToken cancellationToken) =>
        stored.ListByPackAsync(packId, cancellationToken);

    public Task<IReadOnlyList<CompendiumEntry>> ListBySystemAsync(RuleSystemId systemId, CancellationToken cancellationToken) =>
        stored.ListBySystemAsync(systemId, cancellationToken);

    public Task<IReadOnlyList<EntryVersion>> ListVersionsAsync(ContentPackId packId, CancellationToken cancellationToken) =>
        stored.ListVersionsAsync(packId, cancellationToken);

    public Task<IReadOnlyList<EntryVersion>> FindVersionsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken) =>
        stored.FindVersionsAsync(ids, cancellationToken);

    public Task<IReadOnlyList<EntryOutline>> FindOutlinesAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken) =>
        stored.FindOutlinesAsync(ids, cancellationToken);

    public Task<IReadOnlyList<EntryOutline>> ListOutlinesAsync(
        RuleSystemId systemId,
        IReadOnlyCollection<ContentPackId> packs,
        IReadOnlyCollection<ContentPackId> except,
        CancellationToken cancellationToken) =>
        stored.ListOutlinesAsync(systemId, packs, except, cancellationToken);

    public Task<IReadOnlyList<InstalledEntry>> ListInstalledAsync(
        RuleSystemId systemId, IReadOnlyCollection<ContentPackId> except, CancellationToken cancellationToken) =>
        stored.ListInstalledAsync(systemId, except, cancellationToken);

    public Task<IReadOnlyList<EntryFacetData>> ListFacetDataAsync(
        RuleSystemId systemId, IReadOnlyCollection<string> types, CancellationToken cancellationToken) =>
        stored.ListFacetDataAsync(systemId, types, cancellationToken);

    public Task RefreshSortValuesAsync(RuleSystemId systemId, CancellationToken cancellationToken) =>
        stored.RefreshSortValuesAsync(systemId, cancellationToken);

    public Task<IReadOnlyList<CompendiumEntry>> ListWithRemovedLayersAsync(CancellationToken cancellationToken) =>
        stored.ListWithRemovedLayersAsync(cancellationToken);

    public Task<IReadOnlyList<CompendiumEntry>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken) =>
        stored.ListByImageAsync(imageId, cancellationToken);

    public Task<bool> ExistsAsync(CompendiumEntryId id, CancellationToken cancellationToken) =>
        stored.ExistsAsync(id, cancellationToken);

    public Task SaveAsync(IReadOnlyCollection<CompendiumEntry> entries, CancellationToken cancellationToken) =>
        entries.Count == 0 ? Task.CompletedTask : cache.ChangeAsync(() => stored.SaveAsync(entries, cancellationToken));

    public Task DeleteAsync(CompendiumEntryId id, CancellationToken cancellationToken) =>
        cache.ChangeAsync(() => stored.DeleteAsync(id, cancellationToken));

    public Task RestoreMissingLayersAsync(
        CompendiumEntryId id, IReadOnlyCollection<EntryLayer> layers, CancellationToken cancellationToken) =>
        cache.ChangeAsync(() => stored.RestoreMissingLayersAsync(id, layers, cancellationToken));

    private async Task<(IReadOnlyList<CompendiumEntryId> Ids, int Total)> FindPageAsync(
        CompendiumSearch search, CancellationToken cancellationToken)
    {
        if (search.Text is not null)
        {
            return await stored.FindIdsAsync(search, cancellationToken);
        }

        var key = ContentKey.Of(
            search.SystemId.Value,
            ContentKey.Books(search.Access, search.SystemId),
            search.Types,
            search.Facets,
            search.Locale,
            search.Tags,
            search.AnyTags,
            search.HideUnlisted,
            search.OnlyRollTables);
        var (ids, total) = await cache.GetAsync(
            ("search", key, search.Order),
            token => stored.FindIdsAsync(search with { Skip = 0, Take = int.MaxValue }, token),
            cancellationToken);
        return ([.. ids.Skip(search.Skip).Take(search.Take)], total);
    }
}
