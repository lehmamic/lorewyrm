using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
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
    ReaderLanguage readers,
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
        ArticleId[] articleIds =
        [
            .. plans.OfType<SessionPlan>().SelectMany(SceneIds)
                .Concat(runs.OfType<SessionRun>().SelectMany(run => run.Path).Select(step => step.SceneId).OfType<ArticleId>())
                .Concat(runs.OfType<SessionRun>().SelectMany(run => run.Npcs).Select(npc => npc.NpcId))
                .Concat(runs.OfType<SessionRun>().SelectMany(run => run.Fights).SelectMany(fight => fight.Known)
                    .Select(fighter => fighter.LiveNpcId).OfType<ArticleId>())
                .Distinct(),
        ];
        WorldId[] worldIds = [.. plans.Select(plan => plan?.GuestWorldId).OfType<WorldId>().Distinct()];

        var playersById = playerIds.Length == 0
            ? []
            : (await users.FindByIdsAsync(playerIds, cancellationToken)).ToDictionary(user => user.Id);
        var articlesById = articleIds.Length == 0
            ? []
            : (await articles.ListByIdsAsync(articleIds, cancellationToken)).ToDictionary(article => article.Id);
        var worldsById = worldIds.Length == 0
            ? []
            : (await worlds.FindByIdsAsync(worldIds, cancellationToken))
                .Where(world => !world.IsDeleted)
                .ToDictionary(world => world.Id);

        var names = await opponentNames.LoadAsync(
            sessions.Zip(runs).SelectMany(pair => (pair.Second?.Fights ?? [])
                .SelectMany(fight => fight.Fighters.Concat(fight.Removed))
                .Select(fighter => new StoredOpponent(
                    campaignsById[pair.First.CampaignId], fighter.Source?.EntryId, fighter.Source?.NpcId))),
            cancellationToken);

        var reader = await readers.GetAsync(cancellationToken);

        return
        [
            .. sessions.Select((session, index) => Create(
                session, campaignsById[session.CampaignId], plans[index], runs[index], playersById, articlesById, worldsById, names, reader)),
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
        Dictionary<ArticleId, Article> articlesById,
        Dictionary<WorldId, World> worldsById,
        ShownOpponentNames names,
        ContentLanguage reader)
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
            plan is null ? null : ToResponse(plan, campaign, articlesById, worldsById, reader),
            run is null ? null : ToResponse(run, campaign, articlesById, names, reader));
    }

    private static SessionRunResponse ToResponse(
        SessionRun run,
        Campaign campaign,
        Dictionary<ArticleId, Article> articlesById,
        ShownOpponentNames names,
        ContentLanguage reader)
    {
        return new SessionRunResponse(
            [.. run.Path.Select(Step)],
            run.Notes,
            [.. run.Fights.Select(Fight)],
            [.. run.Npcs.Select(Npc).OfType<SessionNpcResponse>()],
            [.. run.AbsentCharacterIds.Select(id => id.Value)]);

        SessionNpcResponse? Npc(SessionNpc added) =>
            articlesById.GetValueOrDefault(added.NpcId) is { } npc && npc.IsNpcOf(campaign.Id)
                ? new SessionNpcResponse(added.SceneId.Value, npc.Id.Value, npc.TextFor(reader).Name)
                : null;

        SessionFightResponse Fight(SessionFight fight) =>
            fight.ToResponse(Fighters(fight, fight.Fighters), Fighters(fight, fight.Removed));

        IReadOnlyList<FighterResponse> Fighters(SessionFight fight, IReadOnlyList<Fighter> fighters) =>
        [
            .. fighters.Select(fighter => (fight.IsEnded ? fighter : Live(fighter))
                .ToResponse(names.Of(campaign.Id, fighter.Source?.EntryId, fighter.Source?.NpcId, fighter.Name))),
        ];

        Fighter Live(Fighter fighter) =>
            fighter.LiveNpcId is { } id
            && articlesById.GetValueOrDefault(id) is { Vitals: { } vitals } npc
            && npc.IsNpcOf(campaign.Id)
                ? fighter.Showing(vitals.Value)
                : fighter;

        SessionPathStepResponse Step(SessionPathStep step)
        {
            var scene = step.SceneId is { } id ? articlesById.GetValueOrDefault(id) : null;

            return new SessionPathStepResponse(
                step.Id.Value,
                step.SceneId?.Value,
                scene?.TextFor(reader).Name,
                scene?.IsSceneOf(campaign.Id) ?? false,
                step.Note,
                step.At);
        }
    }

    private SessionPlanResponse ToResponse(
        SessionPlan plan,
        Campaign campaign,
        Dictionary<ArticleId, Article> scenesById,
        Dictionary<WorldId, World> worldsById,
        ContentLanguage reader)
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
                ? new SessionReferenceResponse(article.Id.Value, article.TextFor(reader).Name)
                : null;
    }
}
