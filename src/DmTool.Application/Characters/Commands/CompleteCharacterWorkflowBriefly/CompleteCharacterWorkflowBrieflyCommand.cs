using DmTool.Application.Characters.Play;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.CompleteCharacterWorkflowBriefly;

public sealed record CompleteCharacterWorkflowBrieflyCommand(CharacterId CharacterId, string Locale = "en")
    : ICommand<CharacterCompletionResponse>, ICharacterMessage;
