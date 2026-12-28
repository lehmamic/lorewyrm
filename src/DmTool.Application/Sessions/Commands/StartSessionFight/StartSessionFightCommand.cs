using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.StartSessionFight;

public sealed record StartSessionFightCommand(
    SessionId SessionId, EncounterId EncounterId, string Locale = "en", FightSelectionData? Selection = null)
    : ICommand<SessionResponse>;
