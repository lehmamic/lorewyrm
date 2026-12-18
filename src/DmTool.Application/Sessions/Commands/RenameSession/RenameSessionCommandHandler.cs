using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.RenameSession;

public sealed class RenameSessionCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<RenameSessionCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(RenameSessionCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Title,
            (session, now) => session.Rename(command.Title, now),
            cancellationToken);
}
