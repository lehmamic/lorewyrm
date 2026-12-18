using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionPrepTasks;

public sealed record ChangeSessionPrepTasksCommand(SessionId SessionId, IReadOnlyList<PrepTaskData> Tasks) : ICommand<SessionResponse>;
