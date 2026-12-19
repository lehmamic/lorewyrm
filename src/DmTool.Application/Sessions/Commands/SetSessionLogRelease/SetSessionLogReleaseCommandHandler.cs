using DmTool.Application.Authorization;
using DmTool.Application.Sessions.Logs;
using Mediator;

namespace DmTool.Application.Sessions.Commands.SetSessionLogRelease;

public sealed class SetSessionLogReleaseCommandHandler(SessionLogEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<SetSessionLogReleaseCommand, SessionLogResponse>
{
    public async ValueTask<SessionLogResponse> Handle(
        SetSessionLogReleaseCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.LogId, policy, (log, now) => log.SetRelease(command.IsReleased, now), cancellationToken);
}
