using DmTool.Application.Books;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("ReadableBook")]
public sealed record ReadableBookModel(
    string BookId,
    string Name,
    bool IsLicensed,
    [property: GraphQLDescription("The license of the content pack whose chapters are shown, usually an SPDX id such as CC-BY-4.0.")]
    string? License,
    [property: GraphQLDescription("The attribution the license asks for, as Markdown. Null when the content pack has none.")]
    string? Attribution,
    IReadOnlyList<ReadableChapterModel> Chapters,
    [property: GraphQLDescription("The cover picture of the book. Null when no content pack brings one.")] string? CoverImageId)
{
    public static ReadableBookModel From(ReadableBookResponse book) =>
        new(
            book.BookId,
            book.Name,
            book.IsLicensed,
            book.License,
            book.Attribution,
            [.. book.Chapters.Select(ReadableChapterModel.From)],
            book.CoverImageId?.ToString());
}
