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
    [property: GraphQLDescription("The campaign to pass to /images/{id} with the image ids.")] Guid ImageCampaignId,
    IReadOnlyList<BookSectionImageModel> Images,
    BookSectionLinkModel? Previous,
    BookSectionLinkModel? Next)
{
    public static BookSectionModel From(BookSectionResponse section, CampaignId campaignId) =>
        new(
            section.BookId,
            section.ChapterId,
            section.SectionId,
            section.ChapterTitle,
            section.Title,
            section.Text,
            section.Language,
            section.Page,
            campaignId.Value,
            [.. section.Images.Select(BookSectionImageModel.From)],
            section.Previous is null ? null : BookSectionLinkModel.From(section.Previous),
            section.Next is null ? null : BookSectionLinkModel.From(section.Next));
}
