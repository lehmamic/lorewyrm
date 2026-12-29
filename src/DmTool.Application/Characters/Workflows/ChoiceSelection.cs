using System.Text.Json.Nodes;

namespace DmTool.Application.Characters.Workflows;

// What a change writes into one choice, as the choice fields of the app do
internal sealed record ChoiceSelection(
    JsonObject? Selection,
    string Summary,
    IReadOnlyDictionary<string, int?>? Values = null,
    IReadOnlyCollection<string>? Drops = null,
    IReadOnlyCollection<string>? Resets = null);
