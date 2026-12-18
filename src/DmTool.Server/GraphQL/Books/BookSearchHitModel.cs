using DmTool.Application.Books;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("BookSearchHit")]
public sealed record BookSearchHitModel(
    string BookId,
    string BookName,
    string ChapterId,
    string ChapterTitle,
    string SectionId,
    string SectionTitle,
    int? Page,
    string Snippet)
{
    public static BookSearchHitModel From(BookSearchHitResponse hit) =>
        new(
            hit.BookId,
            hit.BookName,
            hit.ChapterId,
            hit.ChapterTitle,
            hit.SectionId,
            hit.SectionTitle,
            hit.Page,
            hit.Snippet);
}
