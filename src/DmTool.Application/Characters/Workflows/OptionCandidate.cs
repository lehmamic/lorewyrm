using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

// An option before its page is chosen, so that only the shown ones get their texts
internal sealed record OptionCandidate(
    string Id,
    string Name,
    IReadOnlyList<string> Names,
    bool IsChosen,
    OptionView View,
    JsonElement? Entry = null,
    JsonElement? Option = null,
    bool? IsEquipped = null,
    string? Roll = null,
    IReadOnlyList<WorkflowPriceResponse>? Prices = null);
