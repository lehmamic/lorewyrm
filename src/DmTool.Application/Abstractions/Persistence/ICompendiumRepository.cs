using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICompendiumRepository : ICompendiumEntryReader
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

    Task<IReadOnlyList<CompendiumEntry>> ListWithRemovedLayersAsync(CancellationToken cancellationToken);

    Task<IReadOnlyList<CompendiumEntry>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken);

    Task SaveAsync(IReadOnlyCollection<CompendiumEntry> entries, CancellationToken cancellationToken);
}
