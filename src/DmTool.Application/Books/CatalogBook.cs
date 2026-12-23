using DmTool.Domain.Compendium;

namespace DmTool.Application.Books;

internal sealed record CatalogBook(
    BookId Id,
    SourceKind Kind,
    LocalizedText Name,
    string OriginalLanguage,
    string Version,
    string License,
    string? Attribution)
{
    public string NameIn(string locale) => Name.Resolve(locale, OriginalLanguage).Text;
}
