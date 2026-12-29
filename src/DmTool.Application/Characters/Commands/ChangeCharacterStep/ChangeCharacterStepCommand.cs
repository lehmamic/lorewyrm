using DmTool.Application.Characters.Workflows;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterStep;

public sealed record ChangeCharacterStepCommand(
    CharacterId CharacterId, string StepId, CharacterStepChanges Changes, string Locale = "en")
    : ICommand<CharacterStepChangeResponse>, ICharacterMessage;
