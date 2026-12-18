using DmTool.Application.Authorization;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionPrepTasks;

public sealed class ChangeSessionPrepTasksCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeSessionPrepTasksCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ChangeSessionPrepTasksCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.PrepTasks,
            (session, now) => session.ChangePrepTasks(
                [.. command.Tasks.Select(task => new PrepTask(task.Id ?? PrepTaskId.New(), task.Text, task.IsDone))], now),
            cancellationToken);
}
