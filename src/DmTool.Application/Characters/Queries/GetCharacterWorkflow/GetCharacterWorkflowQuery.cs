using DmTool.Application.Characters.Workflows;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterWorkflow;

public sealed record GetCharacterWorkflowQuery(
    CharacterId CharacterId,
    string? StepId = null,
    string? ChoiceKey = null,
    string? Search = null,
    int Offset = 0,
    int Limit = 0,
    string Locale = "en")
    : IQuery<CharacterWorkflowResponse>, ICharacterMessage;
