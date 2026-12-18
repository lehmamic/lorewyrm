using DmTool.Domain.Sessions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.OpenDatePoll;

public sealed record OpenDatePollCommand(SessionId SessionId, IReadOnlyList<LocalDateTime> Dates) : ICommand<SessionResponse>;
