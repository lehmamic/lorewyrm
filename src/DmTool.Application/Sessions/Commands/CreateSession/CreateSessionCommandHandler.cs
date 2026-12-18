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

        var session = Session.Create(campaign.Id, command.Title, command.Date, clock.GetCurrentInstant());
        await sessions.AddAsync(session, cancellationToken);
        await notifier.NotifyAsync(SessionSnapshot.New, session, campaign, cancellationToken);

        return await responses.CreateAsync(session, campaign, cancellationToken);
    }
}
