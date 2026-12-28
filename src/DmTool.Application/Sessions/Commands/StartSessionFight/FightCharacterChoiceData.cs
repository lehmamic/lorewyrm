using DmTool.Domain.Characters;

namespace DmTool.Application.Sessions.Commands.StartSessionFight;

public sealed record FightCharacterChoiceData(CharacterId CharacterId, bool TakesPart);
