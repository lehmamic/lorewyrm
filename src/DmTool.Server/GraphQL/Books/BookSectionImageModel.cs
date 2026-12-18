using DmTool.Application.Books;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("BookSectionImage")]
public sealed record BookSectionImageModel(
    [property: GraphQLDescription("The file name the text uses, as in images/<file>.")] string File,
    Guid ImageId)
{
    public static BookSectionImageModel From(BookSectionImageResponse image) => new(image.File, image.ImageId);
}
