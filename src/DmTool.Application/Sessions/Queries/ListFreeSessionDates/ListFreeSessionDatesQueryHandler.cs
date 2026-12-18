using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Queries.ListFreeSessionDates;

public sealed class ListFreeSessionDatesQueryHandler(
    ICampaignRepository campaigns, ISessionRepository sessions, IAuthorizationPolicy policy)
    : IQueryHandler<ListFreeSessionDatesQuery, IReadOnlyList<LocalDateTime>>
{
    public const int MaxCount = 20;

    public async ValueTask<IReadOnlyList<LocalDateTime>> Handle(
        ListFreeSessionDatesQuery query, CancellationToken cancellationToken)
    {
        if (query.Count is < 1 or > MaxCount)
        {
            throw new InvalidInputException($"Ask for 1 to {MaxCount} free dates.");
        }

        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var taken = (await sessions.ListByCampaignsAsync([campaign.Id], cancellationToken))
            .Select(session => session.Date?.Date)
            .OfType<LocalDate>()
            .ToHashSet();

        return campaign.Rhythm.NextDates(query.After, query.Count, taken);
    }
}
