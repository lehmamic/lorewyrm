using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record BookSectionDocument(
    string Id,
    string PackId,
    string SystemId,
    string Source,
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
    int SchemaVersion)
{
    public const string CollectionName = "bookSections";

    private const int CurrentSchemaVersion = 1;

    public static BookSectionDocument From(BookSection section) =>
        new(
            section.Id.Value,
            section.PackId.Value,
            section.Id.BookId.SystemId.Value,
            section.Id.BookId.Source,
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
            section.ContentHash,
            CurrentSchemaVersion);

    public BookSection ToSection() =>
        new(
            BookSectionId.From(Id),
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
