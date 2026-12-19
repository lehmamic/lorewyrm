using DmTool.Application.Books;
using DmTool.Domain.Campaigns;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("BookSectionImage")]
public sealed record BookSectionImageModel(
    [property: GraphQLDescription("The file name the text uses, as in images/<file>.")] string File,
    Guid ImageId,
    [property: GraphQLDescription("The campaign to pass to /images/{id}. Null when the section was read without one.")]
    Guid? CampaignId)
{
    public static BookSectionImageModel From(BookSectionImageResponse image, CampaignId? campaignId) =>
        new(image.File, image.ImageId, campaignId?.Value);
}
