using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Queries.GetSessionCalendar;

public sealed record GetSessionCalendarQuery(SessionId SessionId) : IQuery<string?>;
