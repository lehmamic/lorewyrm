namespace DmTool.Domain.Compendium;

public sealed class BookSection : Entity<BookSectionId>
{
    public BookSection(
        BookSectionId id,
        ContentPackId packId,
        SourceKind kind,
        int position,
        LocalizedText chapterTitle,
        LocalizedText title,
        LocalizedText text,
        int? page,
        IReadOnlyList<BookSectionImage> images,
        string originalLanguage,
        IReadOnlyList<string> untranslated,
        string contentHash)
    {
        if (position < 0)
        {
            throw new DomainException($"The book section {id} needs a position in its book.");
        }

        Id = id;
        PackId = packId;
        Kind = kind;
        Position = position;
        ChapterTitle = chapterTitle;
        Title = title;
        Text = text;
        Page = page;
        Images = images;
        OriginalLanguage = originalLanguage;
        Untranslated = untranslated;
        ContentHash = contentHash;
    }

    public ContentPackId PackId { get; }

    public SourceKind Kind { get; }

    public int Position { get; }

    public LocalizedText ChapterTitle { get; }

    public LocalizedText Title { get; }

    public LocalizedText Text { get; }

    public int? Page { get; }

    public IReadOnlyList<BookSectionImage> Images { get; }

    public string OriginalLanguage { get; }

    public IReadOnlyList<string> Untranslated { get; }

    public string ContentHash { get; }

    public bool IsOpen(SourceAccess access) => access.IsUnlocked(Id.BookId, Kind);
}
