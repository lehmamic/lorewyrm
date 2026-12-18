using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.RestoreSession;

public sealed record RestoreSessionCommand(SessionId SessionId) : ICommand<SessionResponse>;
