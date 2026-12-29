using System.Text.Json.Nodes;

namespace DmTool.Application.Characters.Workflows;

internal sealed record ChoiceSelection(
    JsonObject? Selection,
    string Summary,
    IReadOnlyDictionary<string, int?>? Values = null,
    IReadOnlyCollection<string>? Drops = null,
    IReadOnlyCollection<string>? Resets = null);
