namespace DmTool.Domain.Sessions;

public sealed record PrepTask(PrepTaskId Id, string Text, bool IsDone);
