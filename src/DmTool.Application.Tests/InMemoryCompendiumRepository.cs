using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Tests;

internal sealed class InMemoryCompendiumRepository : ICompendiumRepository
{
    private readonly Dictionary<CompendiumEntryId, CompendiumEntry> _entries = [];

    public int SavedCount { get; private set; }

    public int? FailAfter { get; set; }

    public IReadOnlyCollection<CompendiumEntry> All => _entries.Values;

    public CompendiumEntry Seed(CompendiumEntry entry) => _entries[entry.Id] = entry;

    public Task<CompendiumPage> SearchAsync(CompendiumSearch search, CancellationToken cancellationToken)
    {
        var matches = _entries.Values
            .Where(entry => entry.SystemId == search.SystemId && !entry.IsRemoved && !entry.IsLocked(search.Access))
            .Where(entry => search.Types.Count == 0 || search.Types.Contains(entry.Type))
            .Where(entry => search.Text is null
                            || entry.Name.Texts.Values.Any(name => name.Contains(search.Text, StringComparison.OrdinalIgnoreCase)))
            .Where(entry => (search.Facets ?? []).All(facet =>
                entry.Facets.Any(value => value.Key == facet.Key && facet.Values.Contains(value.Value))))
            .Where(entry => (search.Tags ?? []).All(entry.Tags.Contains))
            .Where(entry => search.AnyTags is not { Count: > 0 } || search.AnyTags.Any(entry.Tags.Contains))
            .OrderBy(entry => entry.Name.Resolve(search.Locale, entry.OriginalLanguage).Text, StringComparer.OrdinalIgnoreCase)
            .ThenBy(entry => entry.Id.Value, StringComparer.Ordinal)
            .ToArray();

        return Task.FromResult(new CompendiumPage([.. matches.Skip(search.Skip).Take(search.Take)], matches.Length));
    }

    public Task<CompendiumCounts> CountAsync(
        RuleSystemId systemId, SourceAccess access, string? facetType, CancellationToken cancellationToken)
    {
        var open = _entries.Values
            .Where(entry => entry.SystemId == systemId && !entry.IsRemoved && !entry.IsLocked(access))
            .ToArray();
        return Task.FromResult(new CompendiumCounts(
            open.CountBy(entry => entry.Type).ToDictionary(),
            open.Where(entry => entry.Type == facetType).SelectMany(entry => entry.Facets).CountBy(facet => facet).ToDictionary()));
    }

    public Task<IReadOnlyList<CompendiumEntryName>> ListNamesAsync(
        RuleSystemId systemId, SourceAccess access, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CompendiumEntryName>>(
        [
            .. _entries.Values
                .Where(entry => entry.SystemId == systemId && !entry.IsRemoved && !entry.IsLocked(access))
                .Select(entry => new CompendiumEntryName(
                    entry.Id,
                    entry.Name,
                    entry.OriginalLanguage,
                    entry.Sources,
                    [.. entry.Variants.Select(variant => new VariantName(variant.Source, variant.Kind, variant.Name))])),
        ]);

    public Task<IReadOnlyList<CompendiumEntry>> FindByIdsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CompendiumEntry>>([.. ids.Where(_entries.ContainsKey).Select(id => _entries[id])]);

    public Task<IReadOnlyList<CompendiumEntry>> ListByPackAsync(ContentPackId packId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CompendiumEntry>>([.. _entries.Values.Where(entry => entry.PackId == packId)]);

    public Task<IReadOnlyList<CompendiumEntry>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CompendiumEntry>>([.. _entries.Values.Where(entry => entry.Image?.ImageId == imageId)]);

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
}
