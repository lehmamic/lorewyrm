using DmTool.Domain.Sessions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.ProposeDate;

public sealed record ProposeDateCommand(SessionId SessionId, LocalDateTime Date) : ICommand<SessionResponse>;
