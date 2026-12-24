using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Sessions;

public sealed class SessionResponses(
    IUserRepository users,
    IArticleRepository articles,
    IWorldRepository worlds,
    OpponentNames opponentNames,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy)
{
    public async Task<SessionResponse> CreateAsync(
        Session session, Campaign campaign, CancellationToken cancellationToken) =>
        (await CreateAsync([session], [campaign], cancellationToken))[0];

    public async Task<IReadOnlyList<SessionResponse>> CreateAsync(
        IReadOnlyList<Session> sessions, IReadOnlyCollection<Campaign> campaigns, CancellationToken cancellationToken)
    {
        if (sessions.Count == 0)
        {
            return [];
        }

        var campaignsById = campaigns.ToDictionary(campaign => campaign.Id);
        var plans = sessions
            .Select(session => policy.Reveal(session.Plan, campaignsById[session.CampaignId].Members))
            .ToList();
        var runs = sessions
            .Select(session => policy.Reveal(session.Run, campaignsById[session.CampaignId].Members))
            .ToList();

        UserId[] playerIds =
        [
            .. sessions.Select(session => session.CampaignId).Distinct()
                .SelectMany(id => campaignsById[id].Members.Players).Distinct(),
        ];
        ArticleId[] sceneIds =
        [
            .. plans.OfType<SessionPlan>().SelectMany(SceneIds)
                .Concat(runs.OfType<SessionRun>().SelectMany(run => run.Path).Select(step => step.SceneId).OfType<ArticleId>())
                .Distinct(),
        ];
        WorldId[] worldIds = [.. plans.Select(plan => plan?.GuestWorldId).OfType<WorldId>().Distinct()];

        var playersById = playerIds.Length == 0
            ? []
            : (await users.FindByIdsAsync(playerIds, cancellationToken)).ToDictionary(user => user.Id);
        var scenesById = sceneIds.Length == 0
            ? []
            : (await articles.ListByIdsAsync(sceneIds, cancellationToken)).ToDictionary(article => article.Id);
        var worldsById = worldIds.Length == 0
            ? []
            : (await worlds.FindByIdsAsync(worldIds, cancellationToken))
                .Where(world => !world.IsDeleted)
                .ToDictionary(world => world.Id);

        var names = await opponentNames.LoadAsync(
            sessions.Zip(runs).SelectMany(pair => (pair.Second?.Fights ?? []).SelectMany(fight => fight.Fighters)
                .Select(fighter => new StoredOpponent(campaignsById[pair.First.CampaignId], fighter.EntryId))),
            cancellationToken);

        return
        [
            .. sessions.Select((session, index) => Create(
                session, campaignsById[session.CampaignId], plans[index], runs[index], playersById, scenesById, worldsById, names)),
        ];
    }

    private static IEnumerable<ArticleId> SceneIds(SessionPlan plan) =>
        plan.StartSceneId is { } start ? plan.ExpectedSceneIds.Prepend(start) : plan.ExpectedSceneIds;

    private SessionResponse Create(
        Session session,
        Campaign campaign,
        SessionPlan? plan,
        SessionRun? run,
        Dictionary<UserId, User> playersById,
        Dictionary<ArticleId, Article> scenesById,
        Dictionary<WorldId, World> worldsById,
        ShownOpponentNames names)
    {
        var voters = campaign.Members.Players
            .Select(player => new SessionVoterResponse(
                player.Value, playersById.GetValueOrDefault(player)?.DisplayName, player == currentUser.Id))
            .OrderBy(voter => voter.DisplayName, StringComparer.OrdinalIgnoreCase)
            .ThenBy(voter => voter.UserId)
            .ToList();
        var votersById = voters.ToDictionary(voter => UserId.From(voter.UserId));

        return session.ToResponse(
            new SessionReferenceResponse(campaign.Id.Value, campaign.Name),
            [
                .. session.LiveProposals.OrderBy(proposal => proposal.Date).Select(proposal => new DateProposalResponse(
                    proposal.Id.Value,
                    proposal.Date,
                    proposal.ProposedBy is { } player
                        ? votersById.GetValueOrDefault(player) ?? new SessionVoterResponse(player.Value, null, IsViewer: false)
                        : null,
                    [
                        .. proposal.Votes
                            .Where(vote => votersById.ContainsKey(vote.Key))
                            .Select(vote => new SessionVoteResponse(vote.Key.Value, vote.Value)),
                    ])),
            ],
            voters,
            viewerCanEdit: policy.Can(campaign.Members, CampaignPermission.EditContent),
            viewerCanVote: policy.RoleIn(campaign.Members) == CampaignRole.Player,
            plan is null ? null : ToResponse(plan, campaign, scenesById, worldsById),
            run is null ? null : ToResponse(run, campaign, scenesById, names));
    }

    private static SessionRunResponse ToResponse(
        SessionRun run, Campaign campaign, Dictionary<ArticleId, Article> scenesById, ShownOpponentNames names)
    {
        return new SessionRunResponse(
            [.. run.Path.Select(Step)], run.Notes, [.. run.Fights.Select(Fight)]);

        SessionFightResponse Fight(SessionFight fight) =>
            fight.ToResponse([.. fight.Fighters.Select(fighter =>
                fighter.ToResponse(names.Of(campaign.Id, fighter.EntryId, fighter.Name)))]);

        SessionPathStepResponse Step(SessionPathStep step)
        {
            var scene = step.SceneId is { } id ? scenesById.GetValueOrDefault(id) : null;

            return new SessionPathStepResponse(
                step.Id.Value,
                step.SceneId?.Value,
                scene?.Name,
                scene?.IsSceneOf(campaign.Id) ?? false,
                step.Note,
                step.At);
        }
    }

    private SessionPlanResponse ToResponse(
        SessionPlan plan,
        Campaign campaign,
        Dictionary<ArticleId, Article> scenesById,
        Dictionary<WorldId, World> worldsById)
    {
        return new SessionPlanResponse(
            plan.StartSceneId is { } start ? Scene(start) : null,
            [.. plan.ExpectedSceneIds.Select(Scene).OfType<SessionReferenceResponse>()],
            [.. plan.PrepTasks.Select(task => task.ToResponse())],
            plan.GuestWorldId is { } guest && worldsById.GetValueOrDefault(guest) is { } world
                ? new SessionGuestWorldResponse(world.Id.Value, world.Name, policy.Can(world.Members, WorldPermission.View))
                : null);

        SessionReferenceResponse? Scene(ArticleId id) =>
            scenesById.GetValueOrDefault(id) is { } article && article.IsSceneOf(campaign.Id)
                ? new SessionReferenceResponse(article.Id.Value, article.Name)
                : null;
    }
}
