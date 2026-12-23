using DmTool.Domain.Compendium;

namespace DmTool.Application.Books;

internal sealed record CatalogBook(
    DatedBook Dated,
    LocalizedText Name,
    string OriginalLanguage,
    string Version,
    string License,
    string? Attribution)
{
    public BookId Id => Dated.Id;

    public SourceKind Kind => Dated.Book.Kind;

    public PublicationDate? Published => Dated.Published;

    public string NameIn(string locale) => Name.Resolve(locale, OriginalLanguage).Text;
}
