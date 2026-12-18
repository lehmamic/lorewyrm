using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.DeleteSession;

public sealed record DeleteSessionCommand(SessionId SessionId) : ICommand<SessionId>;
