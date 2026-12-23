using DmTool.Domain.Compendium;
using MongoDB.Bson.Serialization.Attributes;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record BookSectionLayerDocument(
    string PackId,
    SourceKind Kind,
    int Position,
    Dictionary<string, string> ChapterTitle,
    Dictionary<string, string> Title,
    Dictionary<string, string> Text,
    int? Page,
    List<BookSectionImageDocument> Images,
    string OriginalLanguage,
    List<string> Untranslated,
    Dictionary<string, string> SearchTexts,
    string ContentHash,
    [property: BsonIgnoreIfNull] Instant? RetiredAt = null)
{
    public static BookSectionLayerDocument From(BookSection section) =>
        new(
            section.PackId.Value,
            section.Kind,
            section.Position,
            LocalizedTexts.ToDocument(section.ChapterTitle)!,
            LocalizedTexts.ToDocument(section.Title)!,
            LocalizedTexts.ToDocument(section.Text)!,
            section.Page,
            [.. section.Images.Select(BookSectionImageDocument.From)],
            section.OriginalLanguage,
            [.. section.Untranslated],
            SearchableText.PerLanguage(
                section.Text,
                section.OriginalLanguage,
                section.Untranslated,
                language => SearchableText.Normalize(
                    section.Title.Resolve(language, section.OriginalLanguage).Text
                    + "\n"
                    + BookPlainText.Of(section.Text.Resolve(language, section.OriginalLanguage).Text))),
            section.ContentHash);

    public BookSection ToSection(string id) =>
        new(
            BookSectionId.From(id),
            ContentPackId.From(PackId),
            Kind,
            Position,
            LocalizedTexts.FromDocument(ChapterTitle)!,
            LocalizedTexts.FromDocument(Title)!,
            LocalizedTexts.FromDocument(Text)!,
            Page,
            [.. Images.Select(image => image.ToImage())],
            OriginalLanguage,
            Untranslated,
            ContentHash);
}
