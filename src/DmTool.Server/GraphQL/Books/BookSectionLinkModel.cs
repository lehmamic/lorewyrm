using DmTool.Application.Books;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("BookSectionLink")]
public sealed record BookSectionLinkModel(string ChapterId, string SectionId, string Title)
{
    public static BookSectionLinkModel From(BookSectionLinkResponse link) => new(link.ChapterId, link.SectionId, link.Title);
}
