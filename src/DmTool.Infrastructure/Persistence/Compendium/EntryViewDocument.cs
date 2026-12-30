using DmTool.Domain.Compendium;
using MongoDB.Bson.Serialization.Attributes;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record EntryViewDocument(
    string PackId,
    string Source,
    SourceKind Kind,
    Dictionary<string, string> Name,
    string OriginalLanguage,
    List<string> Tags,
    List<string> FacetValues,
    string SearchText,
    Dictionary<string, string> SortNames,
    [property: BsonIgnoreIfNull] Dictionary<string, List<string>>? WordForms = null,
    [property: BsonIgnoreIfNull] Dictionary<string, List<string>>? ListForms = null,
    [property: BsonIgnoreIfDefault] bool IsUnlisted = false,
    [property: BsonIgnoreIfDefault] bool HasRollTable = false,
    [property: BsonIgnoreIfNull] string? CompletedData = null,
    [property: BsonIgnoreIfNull] List<EntrySortValueDocument>? SortValues = null)
{
    public static EntryViewDocument From(EntryView view, IReadOnlyList<string> sortPaths)
    {
        var layer = view.Layer;
        return new EntryViewDocument(
            layer.PackId.Value,
            view.Source,
            view.Kind,
            LocalizedTexts.ToDocument(view.Name)!,
            layer.OriginalLanguage,
            [.. view.Tags],
            [.. view.Facets.Select(CompendiumEntryDocument.FacetValue)],
            SearchableText.Of(view.Name.Texts.Values.Concat(view.Tags)),
            SearchableText.SortNames(view.Name, layer.OriginalLanguage, layer.Untranslated.Concat(layer.Name.Texts.Keys)),
            EntryFormsDocuments.ToDocument(view.Forms.WordForms),
            EntryFormsDocuments.ToDocument(view.Forms.ListForms),
            layer.IsUnlisted,
            view.Rules.RollTable is not null,
            view.Rules.Data == layer.Rules.Data ? null : view.Rules.Data,
            EntrySortValueDocument.ListOf(view.Rules.Data, sortPaths));
    }
}
