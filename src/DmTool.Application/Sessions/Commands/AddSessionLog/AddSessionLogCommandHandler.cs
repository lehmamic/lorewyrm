using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Sessions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.AddSessionLog;

public sealed class AddSessionLogCommandHandler(
    ISessionLogRepository logs,
    SessionLogAccess access,
    SessionLogResponses responses,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<AddSessionLogCommand, SessionLogResponse>
{
    public async ValueTask<SessionLogResponse> Handle(AddSessionLogCommand command, CancellationToken cancellationToken)
    {
        var (session, campaign) = await access.AuthorizeViewAsync(command.SessionId, policy, cancellationToken);
        SessionLogAccess.EnsureCanWrite(command.Kind, campaign, policy);
        await access.EnsureCharacterAsync(command.CharacterId, campaign, cancellationToken);

        var log = SessionLog.Create(
            session,
            currentUser.Id,
            command.Kind,
            command.Text,
            command.Secret,
            command.CharacterId,
            clock.GetCurrentInstant());
        await logs.AddAsync(log, cancellationToken);

        return await responses.CreateAsync(log, campaign, cancellationToken);
    }
}
