using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Domain.Compendium;

public sealed class CompendiumEntry : Entity<CompendiumEntryId>
{
    public const int CurrentSchemaVersion = 1;

    public CompendiumEntry(
        CompendiumEntryId id,
        ContentPackId packId,
        LocalizedText name,
        LocalizedText? description,
        string originalLanguage,
        IReadOnlyList<string> tags,
        IReadOnlyList<EntrySource> sources,
        IReadOnlyList<EntryVariant> variants,
        EntryImage? image,
        IReadOnlyList<string> untranslated,
        EntryRules rules,
        int schemaVersion,
        string contentHash,
        Instant? removedAt,
        IReadOnlyList<EntryFacet>? facets = null)
    {
        if (sources.Count == 0)
        {
            throw new DomainException($"The compendium entry {id} needs a source.");
        }

        Id = id;
        PackId = packId;
        Name = name;
        Description = description;
        OriginalLanguage = originalLanguage;
        Tags = tags;
        Sources = sources;
        Variants = variants;
        Image = image;
        Untranslated = untranslated;
        Rules = rules;
        SchemaVersion = schemaVersion;
        ContentHash = contentHash;
        RemovedAt = removedAt;
        Facets = facets ?? [];
    }

    public ContentPackId PackId { get; }

    public RuleSystemId SystemId => Id.SystemId;

    public string Type => Id.Type;

    public LocalizedText Name { get; }

    public LocalizedText? Description { get; }

    public string OriginalLanguage { get; }

    public IReadOnlyList<string> Tags { get; }

    public IReadOnlyList<EntrySource> Sources { get; }

    public IReadOnlyList<EntryVariant> Variants { get; }

    public EntryImage? Image { get; }

    public IReadOnlyList<string> Untranslated { get; }

    public EntryRules Rules { get; }

    public IReadOnlyList<EntryFacet> Facets { get; }

    public int SchemaVersion { get; }

    public string ContentHash { get; }

    public Instant? RemovedAt { get; private set; }

    public bool IsRemoved => RemovedAt is not null;

    public EntrySource PrimarySource => Sources[0];

    public CompendiumText SelectText(SourceAccess access)
    {
        var candidates = Sources.Select(source => (source.Source, source.Kind))
            .Concat(Variants.Select(variant => (variant.Source, variant.Kind)))
            .Distinct()
            .Where(candidate => access.IsUnlocked(SystemId, candidate.Source, candidate.Kind))
            .OrderByDescending(candidate => candidate.Kind == SourceKind.Book)
            .ToArray();

        if (candidates.Length == 0)
        {
            return new CompendiumText(null, Name, null);
        }

        var source = candidates[0].Source;
        var variant = Variants.FirstOrDefault(candidate => candidate.Source == source);

        return variant is null
            ? new CompendiumText(source, Name, Description)
            : new CompendiumText(source, variant.Name ?? Name, variant.Description);
    }

    public bool IsLocked(SourceAccess access) => SelectText(access).Restricted;

    public EntryRules SelectRules(SourceAccess access) => IsLocked(access) ? EntryRules.None : Rules;

    public IReadOnlyList<EntryFacet> SelectFacets(SourceAccess access) => IsLocked(access) ? [] : Facets;

    public bool ShowsImage(SourceAccess access) =>
        Image is not null && access.IsUnlocked(SystemId, PrimarySource.Source, PrimarySource.Kind);

    public void MarkRemoved(Instant now) => RemovedAt ??= now;
}
