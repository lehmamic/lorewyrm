using DmTool.Application.Books;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("ReadableChapter")]
public sealed record ReadableChapterModel(string ChapterId, string Title, IReadOnlyList<ReadableSectionModel> Sections)
{
    public static ReadableChapterModel From(ReadableChapterResponse chapter) =>
        new(chapter.ChapterId, chapter.Title, [.. chapter.Sections.Select(ReadableSectionModel.From)]);
}
