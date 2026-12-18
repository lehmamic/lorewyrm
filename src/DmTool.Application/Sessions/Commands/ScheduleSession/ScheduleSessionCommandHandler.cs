using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ScheduleSession;

public sealed class ScheduleSessionCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<ScheduleSessionCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ScheduleSessionCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Schedule,
            (session, now) => session.Schedule(command.Date, now),
            cancellationToken);
}
