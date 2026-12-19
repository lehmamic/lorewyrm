using DmTool.Application.Authorization;
using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.DeleteSessionLog;

public sealed class DeleteSessionLogCommandHandler(SessionLogEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<DeleteSessionLogCommand, SessionLogId>
{
    public async ValueTask<SessionLogId> Handle(DeleteSessionLogCommand command, CancellationToken cancellationToken)
    {
        await editor.EditAsync(command.LogId, policy, (log, now) => log.Delete(now), cancellationToken);

        return command.LogId;
    }
}
