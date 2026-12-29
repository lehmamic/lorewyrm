namespace DmTool.Application.Characters.Workflows;

public sealed record StepEntryChange(
    string Id,
    bool IsEquipped = false);
