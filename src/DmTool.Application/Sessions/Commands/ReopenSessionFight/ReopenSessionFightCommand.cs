using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ReopenSessionFight;

public sealed record ReopenSessionFightCommand(SessionId SessionId, EncounterId EncounterId) : ICommand<SessionResponse>;
