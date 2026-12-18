using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ProposeDate;

public sealed class ProposeDateCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<ProposeDateCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ProposeDateCommand command, CancellationToken cancellationToken) =>
        await editor.PlayAsync(
            command.SessionId,
            policy,
            (session, player, now) => session.ProposeDate(command.Date, player, now),
            cancellationToken);
}
