using DmTool.Application.Sessions.Queries.ListCampaignSessions;
using DmTool.Application.Sessions.Queries.ListFreeSessionDates;
using DmTool.Server.GraphQL.Campaigns;
using Mediator;
using NodaTime;

namespace DmTool.Server.GraphQL.Sessions;

[ExtendObjectType<CampaignModel>]
internal static partial class CampaignSessionExtensions
{
    public static async Task<IReadOnlyList<SessionModel>> GetSessionsAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListCampaignSessionsQuery(campaign.Id), cancellationToken)).Select(SessionModel.From)];

    [GraphQLDescription("The next dates of the rhythm in periods that hold no session and no open date poll. The period follows the rhythm: the week, two weeks or the month. Empty when the group plays by arrangement.")]
    public static async Task<IReadOnlyList<LocalDateTime>> GetFreeSessionDatesAsync(
        [Parent] CampaignModel campaign,
        LocalDateTime after,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        int first = 10) =>
        await mediator.Send(new ListFreeSessionDatesQuery(campaign.Id, after, first), cancellationToken);
}
