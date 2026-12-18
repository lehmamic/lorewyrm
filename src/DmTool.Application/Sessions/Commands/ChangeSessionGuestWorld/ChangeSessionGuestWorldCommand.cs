using DmTool.Domain.Sessions;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionGuestWorld;

public sealed record ChangeSessionGuestWorldCommand(SessionId SessionId, WorldId? WorldId) : ICommand<SessionResponse>;
