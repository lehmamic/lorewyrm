using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record ContentPackDocument(
    string Id,
    string SystemId,
    string Version,
    string OriginalLanguage,
    List<string> Languages,
    List<ContentSourceDocument> Sources,
    string ContentHash,
    int EntryCount,
    Instant ImportedAt,
    int SchemaVersion,
    List<FacetDefinitionDocument>? Facets = null,
    PackOrigin? Origin = null,
    Instant? FirstImportedAt = null,
    PackRetirementDocument? Retirement = null,
    List<ValueLabelDocument>? Values = null,
    Instant? ReleasedByPluginAt = null)
{
    public const string CollectionName = "contentPacks";

    private const int CurrentSchemaVersion = 1;

    public static ContentPackDocument From(ContentPack pack) =>
        new(
            pack.Id.Value,
            pack.SystemId.Value,
            pack.Version,
            pack.OriginalLanguage,
            [.. pack.Languages],
            [.. pack.Sources.Select(ContentSourceDocument.From)],
            pack.ContentHash,
            pack.EntryCount,
            pack.ImportedAt,
            CurrentSchemaVersion,
            [.. pack.Facets.Select(FacetDefinitionDocument.From)],
            pack.Origin,
            pack.FirstImportedAt,
            pack.Retirement is null ? null : PackRetirementDocument.From(pack.Retirement),
            [.. pack.Values.Select(ValueLabelDocument.From)],
            pack.ReleasedByPluginAt);

    public ContentPack ToPack() =>
        new(
            ContentPackId.From(Id),
            RuleSystemId.From(SystemId),
            Version,
            OriginalLanguage,
            Languages,
            [.. Sources.Select(source => source.ToSource())],
            ContentHash,
            EntryCount,
            ImportedAt,
            [.. (Facets ?? []).Select(facet => facet.ToFacet())],
            Origin ?? PackOrigin.ContentPack,
            FirstImportedAt,
            Retirement?.ToRetirement(),
            [.. (Values ?? []).Select(value => value.ToLabel())],
            ReleasedByPluginAt);
}
