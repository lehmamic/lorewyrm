using DmTool.Application.Books;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("ReadableBook")]
public sealed record ReadableBookModel(
    string BookId, string Name, bool IsLicensed, IReadOnlyList<ReadableChapterModel> Chapters)
{
    public static ReadableBookModel From(ReadableBookResponse book) =>
        new(book.BookId, book.Name, book.IsLicensed, [.. book.Chapters.Select(ReadableChapterModel.From)]);
}
