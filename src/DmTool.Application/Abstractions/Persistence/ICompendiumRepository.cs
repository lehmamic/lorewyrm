using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICompendiumRepository : ICompendiumEntryReader, ICompendiumEntryStore
{
    Task<CompendiumPage> SearchAsync(CompendiumSearch search, CancellationToken cancellationToken);

    Task<CompendiumCounts> CountAsync(
        RuleSystemId systemId, SourceAccess access, string? facetType, CancellationToken cancellationToken);

    Task<IReadOnlyList<CompendiumEntryName>> ListNamesAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken);

    Task<IReadOnlyList<RelatedEntry>> ListRelatedAsync(
        RuleSystemId systemId,
        SourceAccess access,
        string type,
        IReadOnlyCollection<EntryFacet> facets,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<CompendiumEntryId>> ListIdsInSeveralBooksAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken);

    Task<IReadOnlyDictionary<ContentPackId, IReadOnlyDictionary<string, EntryCount>>> CountByPackAndTypeAsync(
        CancellationToken cancellationToken);

    Task<IReadOnlyList<CompendiumEntry>> ListByPackAsync(ContentPackId packId, CancellationToken cancellationToken);

    Task<IReadOnlyList<CompendiumEntry>> ListBySystemAsync(RuleSystemId systemId, CancellationToken cancellationToken);

    Task<IReadOnlyList<EntryVersion>> ListVersionsAsync(ContentPackId packId, CancellationToken cancellationToken);

    Task<IReadOnlyList<EntryVersion>> FindVersionsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<EntryOutline>> FindOutlinesAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<EntryOutline>> ListOutlinesAsync(
        RuleSystemId systemId,
        IReadOnlyCollection<ContentPackId> packs,
        IReadOnlyCollection<ContentPackId> except,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<InstalledEntry>> ListInstalledAsync(
        RuleSystemId systemId, IReadOnlyCollection<ContentPackId> except, CancellationToken cancellationToken);

    Task<IReadOnlyList<EntryFacetData>> ListFacetDataAsync(
        RuleSystemId systemId, IReadOnlyCollection<string> types, CancellationToken cancellationToken);

    Task RefreshSortValuesAsync(RuleSystemId systemId, CancellationToken cancellationToken);

    Task<IReadOnlyList<CompendiumEntry>> ListWithRemovedLayersAsync(CancellationToken cancellationToken);

    Task<IReadOnlyList<CompendiumEntry>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken);
}
