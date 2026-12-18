using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.EndSessionFight;

public sealed record EndSessionFightCommand(SessionId SessionId, EncounterId EncounterId) : ICommand<SessionResponse>;
