using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;

public sealed record CompleteCharacterWorkflowCommand(CharacterId CharacterId, string Locale = "en") : ICommand<CharacterResponse>;
