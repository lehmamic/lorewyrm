using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.MarkSessionPlayed;

public sealed record MarkSessionPlayedCommand(SessionId SessionId) : ICommand<SessionResponse>;
