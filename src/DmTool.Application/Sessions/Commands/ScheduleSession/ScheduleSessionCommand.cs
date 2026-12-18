using DmTool.Domain.Sessions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.ScheduleSession;

public sealed record ScheduleSessionCommand(SessionId SessionId, LocalDateTime Date) : ICommand<SessionResponse>;
