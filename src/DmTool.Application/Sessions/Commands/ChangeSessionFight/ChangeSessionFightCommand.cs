using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionFight;

public sealed record ChangeSessionFightCommand(
    SessionId SessionId,
    EncounterId EncounterId,
    int Round,
    FighterId? ActiveFighterId,
    IReadOnlyList<FighterData> Fighters,
    IReadOnlyList<FighterId>? RemovedFighterIds = null) : ICommand<SessionResponse>;
