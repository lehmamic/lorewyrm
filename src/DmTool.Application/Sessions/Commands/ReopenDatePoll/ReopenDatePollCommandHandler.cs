using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ReopenDatePoll;

public sealed class ReopenDatePollCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<ReopenDatePollCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ReopenDatePollCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Schedule,
            (session, now) => session.ReopenPoll(now),
            cancellationToken);
}
