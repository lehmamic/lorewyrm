using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Queries.ListCampaignStory;

public sealed class ListCampaignStoryQueryHandler(
    ICampaignRepository campaigns,
    ISessionRepository sessions,
    ISessionLogRepository logs,
    SessionLogAccess access,
    SessionLogResponses responses,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCampaignStoryQuery, StoryPageResponse>
{
    private const int FilterBatch = 50;

    public async ValueTask<StoryPageResponse> Handle(ListCampaignStoryQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var played = (await sessions.ListPlayedAsync(campaign.Id, cancellationToken))
            .OrderBy(session => session.Date)
            .ThenBy(session => session.CreatedAt)
            .ThenBy(session => session.Id.Value)
            .ToList();
        if (!query.OldestFirst)
        {
            played.Reverse();
        }

        var limit = Math.Clamp(query.Limit, 1, ListCampaignStoryQuery.MaxLimit);
        var (found, hasNextPage) = await FindPageAsync(query, campaign, played, limit, cancellationToken);
        var entries = (await responses.CreateAsync(
                [.. found.SelectMany(session => session.Entries)], campaign, cancellationToken, query.AsPlayers))
            .ToLookup(entry => entry.SessionId);

        return new StoryPageResponse(
            [
                .. found.Select(session => new StorySessionResponse(
                    session.Position,
                    session.Session.Id.Value,
                    session.Session.Title,
                    session.Session.Date,
                    [.. entries[session.Session.Id.Value]])),
            ],
            hasNextPage);
    }

    private async Task<(IReadOnlyList<Found> Sessions, bool HasNextPage)> FindPageAsync(
        ListCampaignStoryQuery query,
        Campaign campaign,
        IReadOnlyList<PlayedSession> played,
        int limit,
        CancellationToken cancellationToken)
    {
        var isFiltered = query.Kind is not null || query.CharacterId is not null;
        var batchSize = isFiltered ? FilterBatch : limit;
        var found = new List<Found>();

        // With a filter one session more than the page tells whether another one really follows.
        var wanted = isFiltered ? limit + 1 : limit;
        for (var start = Math.Max(query.Offset, 0); start < played.Count && found.Count < wanted; start += batchSize)
        {
            var batch = played.Skip(start).Take(batchSize).ToList();
            var readable = (await logs.ListBySessionsAsync(
                    [.. batch.Select(session => session.Id)], query.Kind, query.CharacterId, cancellationToken))
                .Where(log => CanRead(log, campaign, query.AsPlayers))
                .OrderByDescending(log => log.IsByGameMaster)
                .ThenBy(log => log.CreatedAt)
                .ThenBy(log => log.Id.Value)
                .ToLookup(log => log.SessionId);

            found.AddRange(batch
                .Select((session, index) => new Found(start + index, session, [.. readable[session.Id]]))
                .Where(session => !isFiltered || session.Entries.Count > 0));
        }

        var hasNextPage = isFiltered
            ? found.Count > limit
            : found.Count > 0 && found[^1].Position + 1 < played.Count;

        return ([.. found.Take(limit)], hasNextPage);
    }

    // Only logs of played sessions get here.
    private bool CanRead(SessionLog log, Campaign campaign, bool asPlayers) =>
        asPlayers
            ? log.IsReadByGroup(SessionStatus.Played)
            : access.CanView(log, SessionStatus.Played, campaign, policy);

    private sealed record Found(int Position, PlayedSession Session, IReadOnlyList<SessionLog> Entries);
}
