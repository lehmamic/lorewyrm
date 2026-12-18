using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.CancelDatePoll;

public sealed class CancelDatePollCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<CancelDatePollCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(CancelDatePollCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Schedule,
            (session, now) => session.CancelPoll(now),
            cancellationToken);
}
