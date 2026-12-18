using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions.Commands.ChangeSessionPrepTasks;

public sealed record PrepTaskData(PrepTaskId? Id, string Text, bool IsDone);
