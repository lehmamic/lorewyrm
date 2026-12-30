using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Domain.Compendium;

public sealed class ContentPack : Entity<ContentPackId>
{
    public ContentPack(
        ContentPackId id,
        RuleSystemId systemId,
        string version,
        string originalLanguage,
        IReadOnlyList<string> languages,
        IReadOnlyList<ContentSource> sources,
        string contentHash,
        int entryCount,
        Instant importedAt,
        IReadOnlyList<FacetDefinition>? facets = null,
        PackOrigin origin = PackOrigin.ContentPack,
        Instant? firstImportedAt = null,
        PackRetirement? retirement = null,
        IReadOnlyList<ValueLabel>? values = null,
        Instant? releasedByPluginAt = null)
    {
        if (sources.Count == 0)
        {
            throw new DomainException($"The content pack {id} needs a source.");
        }

        if (sources.Select(source => source.Id).Distinct(StringComparer.Ordinal).Count() != sources.Count)
        {
            throw new DomainException($"The content pack {id} declares a source twice.");
        }

        Id = id;
        SystemId = systemId;
        Version = version;
        OriginalLanguage = originalLanguage;
        Languages = languages;
        Sources = sources;
        ContentHash = contentHash;
        EntryCount = entryCount;
        ImportedAt = importedAt;
        Facets = facets ?? [];
        Origin = origin;
        FirstImportedAt = firstImportedAt ?? importedAt;
        Retirement = retirement;
        Values = values ?? [];
        ReleasedByPluginAt = releasedByPluginAt;
    }

    public RuleSystemId SystemId { get; }

    public string Version { get; }

    public bool IsDevelopment => PluginVersion.TryFrom(Version, out var version) && version.IsDevelopment;

    public string OriginalLanguage { get; }

    public IReadOnlyList<string> Languages { get; }

    public IReadOnlyList<ContentSource> Sources { get; }

    public string ContentHash { get; }

    public int EntryCount { get; }

    public Instant ImportedAt { get; }

    public IReadOnlyList<FacetDefinition> Facets { get; }

    public IReadOnlyList<ValueLabel> Values { get; }

    public PackOrigin Origin { get; }

    public Instant FirstImportedAt { get; }

    public PackRetirement? Retirement { get; }

    public Instant? ReleasedByPluginAt { get; }

    public bool ComesWithPlugin => Origin == PackOrigin.Plugin && ReleasedByPluginAt is null;

    public bool IsRetired => Retirement is { IsRetired: true };

    public ContentPack WithoutContentHash() => With(string.Empty, ImportedAt, FirstImportedAt, Retirement);

    public ContentPack WithImportedAt(Instant importedAt) => With(ContentHash, importedAt, FirstImportedAt, Retirement);

    public ContentPack Continuing(ContentPack installed) =>
        With(
            ContentHash,
            ImportedAt,
            installed.FirstImportedAt,
            installed.Retirement is { IsRetired: true, CanBeRestored: false } cleanedUp
                ? cleanedUp with { RestoredAt = ImportedAt, CleanedUpAt = null }
                : installed.Retirement);

    public ContentPack ReleaseFromPlugin(Instant now) => ComesWithPlugin ? WithRelease(now) : this;

    public ContentPack ReturnToPlugin() => ReleasedByPluginAt is null ? this : WithRelease(null);

    public void EnsureCanBeRetired()
    {
        if (Origin == PackOrigin.Plugin)
        {
            throw new DomainException($"The content pack {Id} came with a plugin, so it cannot be retired.");
        }
    }

    public ContentPack Retire(Instant now)
    {
        EnsureCanBeRetired();
        return IsRetired ? this : With(ContentHash, ImportedAt, FirstImportedAt, new PackRetirement(now, null));
    }

    public void EnsureCanBeRestored()
    {
        if (Retirement is { IsRetired: true, CanBeRestored: false })
        {
            throw new DomainException(
                $"Entries of the content pack {Id} were deleted, so it cannot be restored. Upload it again to bring it back.");
        }
    }

    public ContentPack Restore(Instant now)
    {
        EnsureCanBeRestored();
        return Retirement is { IsRetired: true } retired
            ? With(ContentHash, ImportedAt, FirstImportedAt, retired with { RestoredAt = now })
            : this;
    }

    public ContentPack CleanUp(Instant now) =>
        Retirement is { IsRetired: true } retired
            ? With(ContentHash, ImportedAt, FirstImportedAt, retired with { CleanedUpAt = now })
            : this;

    public ContentSource? FindSource(string id) => Sources.FirstOrDefault(source => source.Id == id);

    private ContentPack With(string contentHash, Instant importedAt, Instant firstImportedAt, PackRetirement? retirement) =>
        new(
            Id, SystemId, Version, OriginalLanguage, Languages, Sources, contentHash, EntryCount, importedAt, Facets, Origin,
            firstImportedAt, retirement, Values, ReleasedByPluginAt);

    private ContentPack WithRelease(Instant? releasedByPluginAt) =>
        new(
            Id, SystemId, Version, OriginalLanguage, Languages, Sources, ContentHash, EntryCount, ImportedAt, Facets, Origin,
            FirstImportedAt, Retirement, Values, releasedByPluginAt);
}
