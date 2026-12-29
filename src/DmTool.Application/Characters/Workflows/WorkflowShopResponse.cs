namespace DmTool.Application.Characters.Workflows;

public sealed record WorkflowShopResponse(
    long Budget,
    long Spent,
    IReadOnlyList<WorkflowCurrencyResponse> Currencies,
    IReadOnlyList<WorkflowPurchaseResponse> Purchases,
    WorkflowOptionPageResponse Items);
