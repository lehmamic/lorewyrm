using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Sessions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.CreateSession;

public sealed class CreateSessionCommandHandler(
    ICampaignRepository campaigns,
    ISessionRepository sessions,
    IArticleRepository articles,
    IWorldRepository worlds,
    SessionResponses responses,
    SessionNotifier notifier,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<CreateSessionCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(CreateSessionCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        var expected = command.ExpectedSceneIds ?? [];
        await articles.EnsurePlannedScenesAsync(command.StartSceneId, expected, campaign.Id, cancellationToken);
        await worlds.EnsureGuestAsync(command.GuestWorldId, campaign, policy, cancellationToken);

        var now = clock.GetCurrentInstant();
        var session = Session.Create(campaign.Id, command.Title, command.Date, now);

        if (command.StartSceneId is not null || expected.Count > 0)
        {
            session.ChangeScenes(command.StartSceneId, expected, now);
        }

        if (command.PrepTasks is { Count: > 0 } tasks)
        {
            session.ChangePrepTasks(
                [.. tasks.Select(task => new PrepTask(PrepTaskId.New(), task.Text, task.IsDone))], now);
        }

        if (command.GuestWorldId is { } guestWorldId)
        {
            session.ChangeGuestWorld(guestWorldId, now);
        }

        await sessions.AddAsync(session, cancellationToken);
        await notifier.NotifyAsync(SessionSnapshot.New, session, campaign, cancellationToken);

        return await responses.CreateAsync(session, campaign, cancellationToken);
    }
}
