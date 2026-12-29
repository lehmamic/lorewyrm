using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Queries.ListNewSessionLogs;

public sealed class ListNewSessionLogsQueryHandler(
    ICampaignRepository campaigns,
    ISessionRepository sessions,
    ISessionLogRepository logs,
    SessionLogAccess access,
    SessionLogResponses responses,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock)
    : IQueryHandler<ListNewSessionLogsQuery, IReadOnlyList<NewSessionLogResponse>>
{
    private static readonly Duration Window = Duration.FromDays(30);

    public async ValueTask<IReadOnlyList<NewSessionLogResponse>> Handle(
        ListNewSessionLogsQuery query, CancellationToken cancellationToken)
    {
        var mine = (await campaigns.ListForMemberAsync(currentUser.Id, cancellationToken))
            .Where(campaign => policy.Can(campaign.Members, CampaignPermission.View))
            .ToDictionary(campaign => campaign.Id);

        if (mine.Count == 0)
        {
            return [];
        }

        var since = clock.GetCurrentInstant() - Window;
        var sessionsById = (await sessions.ListByCampaignsAsync([.. mine.Keys], cancellationToken))
            .ToDictionary(session => session.Id);
        var candidates = await logs.ListSharedCandidatesAsync(
            [.. mine.Keys],
            [.. sessionsById.Values.Where(session => session.PlayedAt >= since).Select(session => session.Id)],
            since,
            cancellationToken);

        var newest = candidates
            .Where(log => log.AuthorId != currentUser.Id)
            .Select(log => (Log: log, Session: sessionsById.GetValueOrDefault(log.SessionId)))
            .Where(found => found.Session is not null
                            && access.CanView(found.Log, found.Session.Status, mine[found.Session.CampaignId], policy))
            .Select(found => (found.Log, Session: found.Session!, SharedSince: found.Log.SharedSince(found.Session!)))
            .Where(found => found.SharedSince >= since)
            .OrderByDescending(found => found.SharedSince)
            .ThenByDescending(found => found.Log.CreatedAt)
            .ThenBy(found => found.Log.Id.Value)
            .Take(Math.Clamp(query.Limit, 1, ListNewSessionLogsQuery.MaxLimit))
            .ToList();

        var people = await responses.LoadPeopleAsync([.. newest.Select(found => found.Log)], cancellationToken);

        return
        [
            .. newest.Select(found =>
            {
                var campaign = mine[found.Session.CampaignId];

                return new NewSessionLogResponse(
                    found.Log.Id.Value,
                    found.Log.Kind,
                    people.AuthorOf(found.Log),
                    people.CharacterOf(found.Log),
                    found.Log.Text,
                    found.SharedSince!.Value,
                    new SessionReferenceResponse(found.Session.Id.Value, found.Session.Title),
                    new SessionReferenceResponse(campaign.Id.Value, campaign.Name));
            }),
        ];
    }
}
