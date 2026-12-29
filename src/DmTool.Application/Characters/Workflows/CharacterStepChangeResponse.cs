namespace DmTool.Application.Characters.Workflows;

public sealed record CharacterStepChangeResponse(
    Guid CharacterId,
    string StepId,
    IReadOnlyList<string> Changed,
    IReadOnlyList<FallenChoiceResponse> Fallen,
    IReadOnlyList<string> Problems,
    IReadOnlyList<string> OpenSteps);
