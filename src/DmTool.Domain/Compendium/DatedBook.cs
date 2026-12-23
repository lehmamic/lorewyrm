using NodaTime;

namespace DmTool.Domain.Compendium;

public sealed record DatedBook(PackBook Book, PublicationDate? Published)
{
    public BookId Id => Book.BookId;

    public LocalDate Day => Published?.Day ?? LocalDate.MinIsoValue;

    public static DatedBook WithoutPack(BookId book) =>
        new(PackBook.Of(book, ContentPackId.From("none"), SourceKind.Book, installed: null), Published: null);

    public bool Beats(DatedBook other) =>
        Day != other.Day ? Day > other.Day : PackBook.Precedence.Compare(Book, other.Book) < 0;
}
