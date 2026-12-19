using DmTool.Application.Authorization;
using DmTool.Application.Sessions.Logs;
using Mediator;

namespace DmTool.Application.Sessions.Commands.UpdateSessionLog;

public sealed class UpdateSessionLogCommandHandler(
    SessionLogEditor editor, SessionLogAccess access, IAuthorizationPolicy policy)
    : ICommandHandler<UpdateSessionLogCommand, SessionLogResponse>
{
    public async ValueTask<SessionLogResponse> Handle(
        UpdateSessionLogCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.LogId,
            policy,
            (log, campaign) => command.CharacterId == log.CharacterId
                ? Task.CompletedTask
                : access.EnsureCharacterAsync(command.CharacterId, campaign, cancellationToken),
            (log, now) => log.Change(
                command.Kind ?? log.Kind, command.Text, command.Secret ?? log.Secret.Value, command.CharacterId, now),
            cancellationToken);
}
