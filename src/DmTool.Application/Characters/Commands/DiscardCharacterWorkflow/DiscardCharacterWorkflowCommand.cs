using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.DiscardCharacterWorkflow;

public sealed record DiscardCharacterWorkflowCommand(CharacterId CharacterId) : ICommand<CharacterResponse>;
