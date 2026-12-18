using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.RefreshCharacterCalculation;

public sealed record RefreshCharacterCalculationCommand(CharacterId CharacterId) : ICommand<CharacterResponse>;
