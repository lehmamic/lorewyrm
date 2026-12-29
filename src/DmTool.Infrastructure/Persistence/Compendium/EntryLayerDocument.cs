using DmTool.Domain.Compendium;
using MongoDB.Bson.Serialization.Attributes;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record EntryLayerDocument(
    string PackId,
    PackOrigin Origin,
    Instant FirstImportedAt,
    Dictionary<string, string> Name,
    Dictionary<string, string>? Description,
    string OriginalLanguage,
    List<string> Tags,
    List<EntrySourceDocument> Sources,
    List<EntryVariantDocument> Variants,
    EntryImageDocument? Image,
    List<string> Untranslated,
    string? Data,
    string? Choices,
    string? Grants,
    string? Rolls,
    string? Progression,
    string? Prerequisites,
    string? Params,
    string? Capacity,
    List<string> FacetValues,
    int SchemaVersion,
    string ContentHash,
    Instant? RemovedAt,
    Instant? RetiredAt = null,
    [property: BsonIgnoreIfNull] List<string>? Replaces = null,
    [property: BsonIgnoreIfNull] Dictionary<string, string>? Summary = null,
    [property: BsonIgnoreIfNull] string? Contents = null,
    [property: BsonIgnoreIfNull] Dictionary<string, List<string>>? WordForms = null,
    [property: BsonIgnoreIfNull] Dictionary<string, List<string>>? ListForms = null,
    [property: BsonIgnoreIfDefault] bool IsUnlisted = false,
    [property: BsonIgnoreIfNull] string? RollTable = null)
{
    public static EntryLayerDocument From(EntryLayer layer) =>
        new(
            layer.PackId.Value,
            layer.Origin,
            layer.FirstImportedAt,
            LocalizedTexts.ToDocument(layer.Name)!,
            LocalizedTexts.ToDocument(layer.Description),
            layer.OriginalLanguage,
            [.. layer.Tags],
            [.. layer.Sources.Select(EntrySourceDocument.From)],
            [.. layer.Variants.Select(EntryVariantDocument.From)],
            layer.Image is null ? null : EntryImageDocument.From(layer.Image),
            [.. layer.Untranslated],
            layer.Rules.Data,
            layer.Rules.Choices,
            layer.Rules.Grants,
            layer.Rules.Rolls,
            layer.Rules.Progression,
            layer.Rules.Prerequisites,
            layer.Rules.Params,
            layer.Rules.Capacity,
            [.. layer.Facets.Select(CompendiumEntryDocument.FacetValue)],
            layer.SchemaVersion,
            layer.ContentHash,
            layer.RemovedAt,
            layer.RetiredAt,
            layer.Replaces.Count == 0 ? null : [.. layer.Replaces.Select(replaced => replaced.Value)],
            LocalizedTexts.ToDocument(layer.Summary),
            layer.Rules.Contents,
            EntryFormsDocuments.ToDocument(layer.Forms.WordForms),
            EntryFormsDocuments.ToDocument(layer.Forms.ListForms),
            layer.IsUnlisted,
            layer.Rules.RollTable);

    public EntryLayer ToLayer() =>
        new(
            ContentPackId.From(PackId),
            Origin,
            FirstImportedAt,
            LocalizedTexts.FromDocument(Name)!,
            LocalizedTexts.FromDocument(Description),
            OriginalLanguage,
            Tags,
            [.. Sources.Select(source => source.ToSource())],
            [.. Variants.Select(variant => variant.ToVariant())],
            Image?.ToImage(),
            Untranslated,
            new EntryRules(Data, Choices, Grants, Rolls, Progression, Prerequisites, Params, Capacity, Contents, RollTable),
            [.. FacetValues.Select(CompendiumEntryDocument.ToFacet)],
            SchemaVersion,
            ContentHash,
            RemovedAt,
            RetiredAt)
        {
            Summary = LocalizedTexts.FromDocument(Summary),
            Forms = EntryFormsDocuments.FromDocument(WordForms, ListForms),
            Replaces = [.. (Replaces ?? []).Select(CompendiumEntryId.From)],
            IsUnlisted = IsUnlisted,
        };
}
