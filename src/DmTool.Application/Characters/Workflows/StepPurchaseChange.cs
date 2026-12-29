namespace DmTool.Application.Characters.Workflows;

public sealed record StepPurchaseChange(
    string EntryId,
    long Quantity,
    long? Bundle = null);
