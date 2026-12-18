using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.FixSessionDate;

public sealed class FixSessionDateCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<FixSessionDateCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(FixSessionDateCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Schedule,
            (session, now) => session.FixDate(command.ProposalId, now),
            cancellationToken);
}
