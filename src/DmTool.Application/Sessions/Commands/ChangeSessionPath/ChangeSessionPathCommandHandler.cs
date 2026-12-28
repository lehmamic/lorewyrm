using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.ChangeSessionPath;

public sealed class ChangeSessionPathCommandHandler(
    SessionEditor editor,
    ISessionRepository sessions,
    IArticleRepository articles,
    PlayedScenes playedScenes,
    IAuthorizationPolicy policy)
    : ICommandHandler<ChangeSessionPathCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ChangeSessionPathCommand command, CancellationToken cancellationToken)
    {
        (Instant At, CampaignId CampaignId)? played = null;
        ArticleId[] before = [];
        ArticleId[] after = [];
        var response = await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Path,
            async (campaign, token) =>
            {
                var known = StepsOf(await sessions.LoadLiveAsync(command.SessionId, token));
                ArticleId[] wanted =
                [
                    .. command.Steps.Where(step => !IsKnown(step, known)).Select(step => step.SceneId).OfType<ArticleId>().Distinct(),
                ];
                await articles.EnsureScenesAsync(wanted, campaign.Id, "A scene of the path is not available in this campaign.", token);
            },
            (session, now) =>
            {
                played = session.Status == SessionStatus.Played && session.PlayedAt is { } playedAt
                    ? (playedAt, session.CampaignId)
                    : null;
                before = [.. session.Run.Value.SceneIds()];
                session.ChangePath(Resolve(command.Steps, StepsOf(session), now), now);
                after = [.. session.Run.Value.SceneIds()];
            },
            cancellationToken);

        if (played is var (at, campaignId))
        {
            await playedScenes.MarkAsync([.. after.Except(before)], at, cancellationToken);

            if (before.Except(after).Any())
            {
                await playedScenes.TakeBackAsync(campaignId, at, after.ToHashSet(), cancellationToken);
            }
        }

        return response;
    }


    private static Dictionary<SessionPathStepId, SessionPathStep> StepsOf(Session session) =>
        session.Run.Value.Path.ToDictionary(step => step.Id);

    private static bool IsKnown(PathStepData step, Dictionary<SessionPathStepId, SessionPathStep> known) =>
        step.Id is { } id && known.ContainsKey(id);

    private static IReadOnlyList<SessionPathStep> Resolve(
        IReadOnlyList<PathStepData> steps, Dictionary<SessionPathStepId, SessionPathStep> known, Instant now) =>
    [
        .. steps.Select(step => IsKnown(step, known)
            ? known[step.Id!.Value]
            : new SessionPathStep(SessionPathStepId.New(), step.SceneId, step.Note, now)),
    ];
}
