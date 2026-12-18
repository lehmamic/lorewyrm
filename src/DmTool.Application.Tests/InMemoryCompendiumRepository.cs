using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;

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
            .OrderBy(entry => entry.Id.Value, StringComparer.Ordinal)
            .ToArray();

        return Task.FromResult(new CompendiumPage([.. matches.Skip(search.Skip).Take(search.Take)], matches.Length));
    }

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
