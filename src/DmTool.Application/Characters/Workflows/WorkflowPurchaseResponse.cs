namespace DmTool.Application.Characters.Workflows;

public sealed record WorkflowPurchaseResponse(
    string EntryId,
    string Name,
    long? Bundle,
    long Quantity);
