using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.RenameSession;

public sealed record RenameSessionCommand(SessionId SessionId, string Title) : ICommand<SessionResponse>;
