using DmTool.Domain.Compendium;
using MongoDB.Bson.Serialization.Attributes;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record CompendiumEntryDocument(
    string Id,
    string PackId,
    string SystemId,
    string Type,
    Dictionary<string, string> Name,
    Dictionary<string, string>? Description,
    string OriginalLanguage,
    List<string> Tags,
    List<EntrySourceDocument> Sources,
    List<EntryVariantDocument> Variants,
    EntryImageDocument? Image,
    Guid? ImageId,
    List<string> Untranslated,
    string? Data,
    string? Choices,
    string? Grants,
    string? Rolls,
    string? Progression,
    string? Prerequisites,
    string? Params,
    string? Capacity,
    int SchemaVersion,
    string ContentHash,
    string SearchText,
    Instant? RemovedAt,
    List<string>? FacetValues = null,
    Dictionary<string, string>? SortNames = null,
    List<EntryLayerDocument>? Layers = null,
    List<EntryViewDocument>? SearchViews = null,
    [property: BsonIgnoreIfNull] string? Contents = null,
    [property: BsonIgnoreIfNull] string? RollTable = null)
{
    public const string CollectionName = "compendiumEntries";

    public static CompendiumEntryDocument From(CompendiumEntry entry, IReadOnlyList<string> sortPaths)
    {
        var main = entry.MainLayer;
        return new CompendiumEntryDocument(
            entry.Id.Value,
            main.PackId.Value,
            entry.SystemId.Value,
            entry.Type,
            LocalizedTexts.ToDocument(main.Name)!,
            LocalizedTexts.ToDocument(main.Description),
            main.OriginalLanguage,
            [.. main.Tags],
            [.. main.Sources.Select(EntrySourceDocument.From)],
            [.. main.Variants.Select(EntryVariantDocument.From)],
            main.Image is null ? null : EntryImageDocument.From(main.Image),
            main.Image?.ImageId.Value,
            [.. main.Untranslated],
            main.Rules.Data,
            main.Rules.Choices,
            main.Rules.Grants,
            main.Rules.Rolls,
            main.Rules.Progression,
            main.Rules.Prerequisites,
            main.Rules.Params,
            main.Rules.Capacity,
            main.SchemaVersion,
            main.ContentHash,
            FormerSearchText(entry.Id, main),
            entry.RemovedAt,
            [.. main.Facets.Select(FacetValue)],
            SearchableText.SortNames(main.Name, main.OriginalLanguage, main.Untranslated),
            [.. entry.Layers.Select(EntryLayerDocument.From)],
            entry.IsRemoved ? [] : [.. entry.Views.Select(view => EntryViewDocument.From(view, sortPaths))],
            main.Rules.Contents,
            main.Rules.RollTable);
    }

    public static string FacetValue(EntryFacet facet) => $"{facet.Key}={facet.Value}";

    public static EntryFacet ToFacet(string value) => value.Split('=', 2) is [var key, var text]
        ? new EntryFacet(key, text)
        : throw new FormatException($"'{value}' is no stored facet value.");

    public CompendiumEntry ToEntry() =>
        Layers is null
            ? ToEntryOfOneLayer(NodaConstants.UnixEpoch)
            : new CompendiumEntry(CompendiumEntryId.From(Id), [.. Layers.Select(layer => layer.ToLayer())]);

    public CompendiumEntry ToEntryOfOneLayer(Instant firstImportedAt) =>
        new(
            CompendiumEntryId.From(Id),
            [
                new EntryLayer(
                    ContentPackId.From(PackId),
                    PackOrigin.ContentPack,
                    firstImportedAt,
                    LocalizedTexts.FromDocument(Name)!,
                    LocalizedTexts.FromDocument(Description),
                    OriginalLanguage,
                    Tags,
                    [.. Sources.Select(source => source.ToSource())],
                    [.. Variants.Select(variant => variant.ToVariant())],
                    Image?.ToImage(),
                    Untranslated,
                    new EntryRules(Data, Choices, Grants, Rolls, Progression, Prerequisites, Params, Capacity, Contents, RollTable),
                    [.. (FacetValues ?? []).Select(ToFacet)],
                    SchemaVersion,
                    ContentHash,
                    RemovedAt),
            ]);

    private static string FormerSearchText(CompendiumEntryId id, EntryLayer layer) =>
        SearchableText.Of(
            layer.Name.Texts.Values
                .Concat(layer.Variants.SelectMany(variant => variant.Name?.Texts.Values ?? []))
                .Concat(layer.Tags)
                .Append(id.Slug));
}
