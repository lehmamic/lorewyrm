using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Queries.ListStoryCharacters;

public sealed class ListStoryCharactersQueryHandler(
    ICampaignRepository campaigns,
    ISessionRepository sessions,
    ISessionLogRepository logs,
    ICharacterRepository characters,
    SessionLogAccess access,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListStoryCharactersQuery, IReadOnlyList<SessionReferenceResponse>>
{
    public async ValueTask<IReadOnlyList<SessionReferenceResponse>> Handle(
        ListStoryCharactersQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var played = await sessions.ListPlayedAsync(campaign.Id, cancellationToken);
        var ids = (await logs.ListDiaryHeadsAsync([.. played.Select(session => session.Id)], cancellationToken))
            .Where(diary => query.AsPlayers ? diary.IsReadByGroup : access.CanView(diary, campaign, policy))
            .Select(diary => diary.CharacterId)
            .Distinct()
            .ToList();

        return
        [
            .. (await characters.FindByIdsAsync(ids, cancellationToken))
                .Where(character => character.Name is not null)
                .Select(character => new SessionReferenceResponse(character.Id.Value, character.Name!))
                .OrderBy(character => character.Name, StringComparer.OrdinalIgnoreCase)
                .ThenBy(character => character.Id),
        ];
    }
}
