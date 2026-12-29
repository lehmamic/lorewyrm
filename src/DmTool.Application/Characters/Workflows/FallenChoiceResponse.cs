namespace DmTool.Application.Characters.Workflows;

public sealed record FallenChoiceResponse(
    string Key,
    string Label,
    IReadOnlyList<string> Names);
