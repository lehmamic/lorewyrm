using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium.Migration;

internal sealed record BookSectionAnswer(
    string Id,
    string PackId,
    SourceKind Kind,
    int Position,
    SortedDictionary<string, string> ChapterTitle,
    SortedDictionary<string, string> Title,
    SortedDictionary<string, string> Text,
    int? Page,
    IReadOnlyList<BookSectionImageDocument> Images,
    string OriginalLanguage,
    IReadOnlyList<string> Untranslated,
    SortedDictionary<string, string> SearchTexts,
    string ContentHash)
{
    public static BookSectionAnswer OfFormer(BookSectionDocument former) =>
        new(
            former.Id,
            former.PackId,
            former.Kind,
            former.Position,
            Sorted(former.ChapterTitle),
            Sorted(former.Title),
            Sorted(former.Text),
            former.Page,
            former.Images,
            former.OriginalLanguage,
            former.Untranslated,
            Sorted(former.SearchTexts),
            former.ContentHash);

    public static BookSectionAnswer OfLayered(BookSectionDocument converted)
    {
        var layer = converted.Layers!.Single();
        var section = layer.ToSection(converted.Id);
        return new BookSectionAnswer(
            section.Id.Value,
            section.PackId.Value,
            section.Kind,
            section.Position,
            EntryAnswer.Texts(section.ChapterTitle)!,
            EntryAnswer.Texts(section.Title)!,
            EntryAnswer.Texts(section.Text)!,
            section.Page,
            [.. section.Images.Select(BookSectionImageDocument.From)],
            section.OriginalLanguage,
            section.Untranslated,
            Sorted(layer.SearchTexts),
            section.ContentHash);
    }

    public string ToComparable() => JsonSerializer.Serialize(this);

    private static SortedDictionary<string, string> Sorted(Dictionary<string, string> texts) => new(texts, StringComparer.Ordinal);
}
