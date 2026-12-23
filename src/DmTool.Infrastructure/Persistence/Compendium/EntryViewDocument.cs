using DmTool.Domain.Compendium;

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
    Dictionary<string, string> SortNames)
{
    public static EntryViewDocument From(EntryView view)
    {
        var layer = view.Layer;
        return new EntryViewDocument(
            layer.PackId.Value,
            view.Source,
            view.Kind,
            LocalizedTexts.ToDocument(view.Name)!,
            layer.OriginalLanguage,
            [.. layer.Tags],
            [.. layer.Facets.Select(CompendiumEntryDocument.FacetValue)],
            SearchableText.Of(view.Name.Texts.Values.Concat(layer.Tags)),
            SearchableText.SortNames(view.Name, layer.OriginalLanguage, layer.Untranslated.Concat(layer.Name.Texts.Keys)));
    }
}
