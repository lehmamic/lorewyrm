using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ReturnToPreviousLevel;

public sealed record ReturnToPreviousLevelCommand(CharacterId CharacterId, int? Level = null) : ICommand<CharacterResponse>;
