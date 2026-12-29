using DmTool.Application.Characters;

namespace DmTool.Server.Mcp;

public sealed record CharacterDraftSummary(Guid CharacterId, string? Name, string WorkflowId, string StepId)
{
    internal static CharacterDraftSummary From(CharacterResponse character) =>
        new(character.Id, character.Name, character.Draft!.WorkflowId, character.Draft.StepId);
}
