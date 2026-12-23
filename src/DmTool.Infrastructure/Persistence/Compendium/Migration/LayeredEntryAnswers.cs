using DmTool.Domain.Compendium;
using DmTool.Domain.Images;

namespace DmTool.Infrastructure.Persistence.Compendium.Migration;

internal static class LayeredEntryAnswers
{
    public static EntryState StateOf(CompendiumEntryDocument document, CompendiumEntry entry) =>
        new(
            entry.Id.Value,
            entry.MainLayer.PackId.Value,
            EntryState.NameOf(entry.MainLayer.Name),
            entry.MainLayer.Untranslated,
            entry.MainLayer.ContentHash,
            EntryState.Milliseconds(entry.RemovedAt),
            EntryState.Counted(document.SearchViews!.Select(view => view.Source)));

    public static EntryAnswer Of(
        CompendiumEntryDocument document, CompendiumEntry entry, SourceAccess access, Guid? imageId)
    {
        var reading = entry.Read(access);
        var listed = document.SearchViews!.FirstOrDefault(view => access.IsUnlocked(entry.SystemId, view.Source, view.Kind));

        return new EntryAnswer(
            reading.PackId.Value,
            reading.TextSource,
            EntryAnswer.Texts(reading.Name)!,
            EntryAnswer.Texts(reading.Description),
            reading.OriginalLanguage,
            reading.Sources,
            reading.Tags,
            reading.Rules,
            reading.Facets,
            reading.Image?.ImageId.Value,
            EntryAnswer.Texts(reading.Image?.Alt),
            reading.Image?.Credit,
            imageId is { } id && entry.ShowsImage(ImageId.From(id), access),
            reading.SchemaVersion,
            listed is null
                ? null
                : new EntryListAnswer(
                    EntryAnswer.Texts(LocalizedTexts.FromDocument(listed.Name))!,
                    listed.OriginalLanguage,
                    listed.Tags,
                    listed.FacetValues,
                    [.. listed.SortNames.Keys.Order(StringComparer.Ordinal)]));
    }
}
