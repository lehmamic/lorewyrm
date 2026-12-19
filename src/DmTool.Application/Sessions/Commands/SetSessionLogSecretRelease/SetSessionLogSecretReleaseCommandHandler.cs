using DmTool.Application.Authorization;
using DmTool.Application.Sessions.Logs;
using Mediator;

namespace DmTool.Application.Sessions.Commands.SetSessionLogSecretRelease;

public sealed class SetSessionLogSecretReleaseCommandHandler(SessionLogEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<SetSessionLogSecretReleaseCommand, SessionLogResponse>
{
    public async ValueTask<SessionLogResponse> Handle(
        SetSessionLogSecretReleaseCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.LogId, policy, (log, now) => log.SetSecretRelease(command.IsReleased, now), cancellationToken);
}
