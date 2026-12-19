using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Server.Mcp;

public sealed record OverviewSession(Guid Id, string Title, SessionStatus Status, LocalDateTime? Date, int? OpenPrepTasks)
{
    internal static OverviewSession From(SessionResponse session) =>
        new(session.Id, session.Title, session.Status, session.Date, session.Plan?.PrepTasks.Count(task => !task.IsDone));
}
