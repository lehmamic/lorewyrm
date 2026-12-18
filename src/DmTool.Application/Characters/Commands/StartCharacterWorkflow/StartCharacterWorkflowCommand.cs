using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.StartCharacterWorkflow;

public sealed record StartCharacterWorkflowCommand(CharacterId CharacterId, string WorkflowId) : ICommand<CharacterResponse>;
