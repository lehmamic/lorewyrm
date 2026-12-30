using DmTool.Application.Encounters;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.AddSessionFighters;

public sealed record AddSessionFightersCommand(
    SessionId SessionId,
    EncounterId EncounterId,
    IReadOnlyList<CharacterId> CharacterIds,
    IReadOnlyList<CombatantData> Combatants,
    string Locale = "en",
    IReadOnlyList<HazardId>? HazardIds = null) : ICommand<SessionResponse>;
