namespace DmTool.Application.Characters.Workflows;

public sealed record CharacterStepChanges(
    string? Name = null,
    IReadOnlyList<StepEntryChange>? Entries = null,
    IReadOnlyList<StepChoiceChange>? Choices = null,
    IReadOnlyDictionary<string, int>? Values = null,
    IReadOnlyDictionary<string, string>? Texts = null,
    IReadOnlyList<StepPurchaseChange>? Purchases = null);
