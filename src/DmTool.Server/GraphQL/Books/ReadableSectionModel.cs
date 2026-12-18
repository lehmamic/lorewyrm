using DmTool.Application.Books;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("ReadableSection")]
public sealed record ReadableSectionModel(string SectionId, string Title, int? Page)
{
    public static ReadableSectionModel From(ReadableSectionResponse section) => new(section.SectionId, section.Title, section.Page);
}
