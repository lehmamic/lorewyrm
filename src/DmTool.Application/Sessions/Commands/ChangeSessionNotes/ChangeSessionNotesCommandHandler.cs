using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionNotes;

public sealed class ChangeSessionNotesCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeSessionNotesCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ChangeSessionNotesCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Notes,
            (session, now) => session.ChangeNotes(command.Notes, now),
            cancellationToken);
}
