using DmTool.Application.Books;
using DmTool.Domain.Campaigns;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("BookSection")]
public sealed record BookSectionModel(
    string BookId,
    string ChapterId,
    string SectionId,
    string ChapterTitle,
    string Title,
    string Text,
    string Language,
    int? Page,
    [property: GraphQLDeprecated("Use campaignId of the image."), GraphQLDescription("The campaign to pass to /images/{id} with the image ids. The empty id without a campaign.")] Guid ImageCampaignId,
    IReadOnlyList<BookSectionImageModel> Images,
    BookSectionLinkModel? Previous,
    BookSectionLinkModel? Next)
{
    public static BookSectionModel From(BookSectionResponse section, CampaignId? campaignId) =>
        new(
            section.BookId,
            section.ChapterId,
            section.SectionId,
            section.ChapterTitle,
            section.Title,
            section.Text,
            section.Language,
            section.Page,
            campaignId?.Value ?? Guid.Empty,
            [.. section.Images.Select(image => BookSectionImageModel.From(image, campaignId))],
            section.Previous is null ? null : BookSectionLinkModel.From(section.Previous),
            section.Next is null ? null : BookSectionLinkModel.From(section.Next));
}
