using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ReopenPlayedSession;

public sealed record ReopenPlayedSessionCommand(SessionId SessionId) : ICommand<SessionResponse>;
