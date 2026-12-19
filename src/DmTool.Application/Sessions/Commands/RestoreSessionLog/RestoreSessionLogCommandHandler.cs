using DmTool.Application.Authorization;
using DmTool.Application.Sessions.Logs;
using Mediator;

namespace DmTool.Application.Sessions.Commands.RestoreSessionLog;

public sealed class RestoreSessionLogCommandHandler(SessionLogEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<RestoreSessionLogCommand, SessionLogResponse>
{
    public async ValueTask<SessionLogResponse> Handle(
        RestoreSessionLogCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.LogId, policy, (log, now) => log.Restore(now), cancellationToken);
}
