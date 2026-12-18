using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ClearSessionDate;

public sealed record ClearSessionDateCommand(SessionId SessionId) : ICommand<SessionResponse>;
