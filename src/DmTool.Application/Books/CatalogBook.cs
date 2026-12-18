using DmTool.Domain.Compendium;

namespace DmTool.Application.Books;

internal sealed record CatalogBook(BookId Id, LocalizedText Name, string OriginalLanguage)
{
    public BookResponse ToResponse(string locale) => new(Id.Value, Id.SystemId.Value, NameIn(locale));

    public string NameIn(string locale) => Name.Resolve(locale, OriginalLanguage).Text;
}
