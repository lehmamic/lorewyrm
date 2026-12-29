using DmTool.Application.Characters.Workflows;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListCharacterWorkflows;

public sealed record ListCharacterWorkflowsQuery(CharacterId CharacterId, string Locale = "en")
    : IQuery<CharacterWorkflowsResponse>, ICharacterMessage;
