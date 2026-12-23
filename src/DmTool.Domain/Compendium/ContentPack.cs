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
        IReadOnlyList<FacetDefinition>? facets = null)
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

    public ContentPack WithoutContentHash() =>
        new(Id, SystemId, Version, OriginalLanguage, Languages, Sources, string.Empty, EntryCount, ImportedAt, Facets);

    public ContentPack WithImportedAt(Instant importedAt) =>
        new(Id, SystemId, Version, OriginalLanguage, Languages, Sources, ContentHash, EntryCount, importedAt, Facets);

    public ContentSource? FindSource(string id) => Sources.FirstOrDefault(source => source.Id == id);
}
