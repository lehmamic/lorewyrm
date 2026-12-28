using DmTool.Application.Books;
using DmTool.Domain.Campaigns;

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
    [property: GraphQLDescription("The cover picture of the book. Null when no content pack brings one.")] string? CoverImageId,
    [property: GraphQLDescription("The campaign to pass to /images/{id} for the cover. Null when the books were read without one.")]
    Guid? CoverCampaignId)
{
    public static ReadableBookModel From(ReadableBookResponse book, CampaignId? campaignId) =>
        new(
            book.BookId,
            book.Name,
            book.IsLicensed,
            book.License,
            book.Attribution,
            [.. book.Chapters.Select(ReadableChapterModel.From)],
            book.CoverImageId?.ToString(),
            campaignId?.Value);
}
