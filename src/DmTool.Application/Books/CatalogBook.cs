using DmTool.Domain.Compendium;
using DmTool.Domain.Images;

namespace DmTool.Application.Books;

internal sealed record CatalogBook(
    DatedBook Dated,
    LocalizedText Name,
    string OriginalLanguage,
    string Version,
    string License,
    string? Attribution,
    ImageId? Cover)
{
    public BookId Id => Dated.Id;

    public SourceKind Kind => Dated.Book.Kind;

    public PublicationDate? Published => Dated.Published;

    public string NameIn(string locale) => Name.Resolve(locale, OriginalLanguage).Text;
}
