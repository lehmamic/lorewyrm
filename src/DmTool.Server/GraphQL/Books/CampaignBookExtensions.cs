using DmTool.Application.Books.Queries.HasImportedBooks;
using DmTool.Application.Books.Queries.ListCampaignBooks;
using DmTool.Server.GraphQL.Campaigns;
using Mediator;

namespace DmTool.Server.GraphQL.Books;

[ExtendObjectType<CampaignModel>]
internal static partial class CampaignBookExtensions
{
    [GraphQLDescription("The books that are open in the campaign and, for a game master, the books to unlock: the own ones, for administrators every book of the rule system.")]
    public static async Task<IReadOnlyList<CampaignBookModel>> GetBooksAsync(
        [Parent] CampaignModel campaign,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        [
            .. (await mediator.Send(new ListCampaignBooksQuery(campaign.Id, locale), cancellationToken))
                .Select(book => CampaignBookModel.From(book, campaign.Id)),
        ];

    [GraphQLDescription("Whether the server has any licensed book for the rule system of the campaign.")]
    public static async Task<bool> GetHasImportedBooksAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new HasImportedBooksQuery(campaign.Id), cancellationToken);
}
