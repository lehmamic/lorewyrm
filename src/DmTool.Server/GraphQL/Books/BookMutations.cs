using DmTool.Application.Books.Commands.AssignBook;
using DmTool.Application.Books.Commands.LockCampaignBook;
using DmTool.Application.Books.Commands.OrderCampaignBooks;
using DmTool.Application.Books.Commands.RevokeBook;
using DmTool.Application.Books.Commands.UnlockCampaignBook;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Server.GraphQL.Campaigns;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Books;

[MutationType]
internal static partial class BookMutations
{
    [Error<ValidationError>]
    public static async Task<BookOwnerModel> AssignBookAsync(
        [ID("BookOwner")] UserId userId,
        [GraphQLType<NonNullType<IdType>>] string bookId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        BookOwnerModel.From(await mediator.Send(new AssignBookCommand(userId, bookId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<BookOwnerModel> RevokeBookAsync(
        [ID("BookOwner")] UserId userId,
        [GraphQLType<NonNullType<IdType>>] string bookId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        BookOwnerModel.From(await mediator.Send(new RevokeBookCommand(userId, bookId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> UnlockCampaignBookAsync(
        [ID("Campaign")] CampaignId campaignId,
        [GraphQLType<NonNullType<IdType>>] string bookId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new UnlockCampaignBookCommand(campaignId, bookId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> LockCampaignBookAsync(
        [ID("Campaign")] CampaignId campaignId,
        [GraphQLType<NonNullType<IdType>>] string bookId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new LockCampaignBookCommand(campaignId, bookId), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Sets which of the unlocked books wins when two of them define an entry differently, best first. An empty list goes back to the order by date.")]
    public static async Task<CampaignModel> OrderCampaignBooksAsync(
        [ID("Campaign")] CampaignId campaignId,
        [GraphQLType<NonNullType<ListType<NonNullType<IdType>>>>] IReadOnlyList<string> bookIds,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new OrderCampaignBooksCommand(campaignId, bookIds), cancellationToken));
}
