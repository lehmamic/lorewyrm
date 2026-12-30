using DmTool.Domain.Compendium;
using Microsoft.Extensions.Caching.Memory;

namespace DmTool.Infrastructure.Persistence.Compendium;

// Another server can change an entry, so a kept one counts only after a comparison with its stored version.
internal sealed class CompendiumEntryCache : IDisposable
{
    private const int MaxEntries = 1000;

    private readonly MemoryCache _entries = new(new MemoryCacheOptions { SizeLimit = MaxEntries });

    public CompendiumEntry? Find(CompendiumEntryId id) => _entries.Get<CompendiumEntry>(id);

    public void Keep(CompendiumEntry entry) =>
        _entries.Set(entry.Id, entry, new MemoryCacheEntryOptions { Size = 1 });

    public void Remove(CompendiumEntryId id) => _entries.Remove(id);

    public void Dispose() => _entries.Dispose();
}
