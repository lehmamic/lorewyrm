using DmTool.Application.Books;
using DmTool.Domain.Campaigns;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("CampaignBook")]
public sealed record CampaignBookModel(
    [property: GraphQLType<NonNullType<IdType>>] string Id,
    [property: GraphQLType<NonNullType<IdType>>] string BookId,
    string Name,
    bool IsOpen,
    bool UnlockedByViewer,
    bool ViewerCanUnlock)
{
    public static CampaignBookModel From(CampaignBookResponse book, CampaignId campaign) =>
        new($"{campaign}:{book.BookId}", book.BookId, book.Name, book.IsOpen, book.UnlockedByViewer, book.ViewerCanUnlock);
}
