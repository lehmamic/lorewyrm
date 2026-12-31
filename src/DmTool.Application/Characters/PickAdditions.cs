using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.RulePlugins;

namespace DmTool.Application.Characters;

// An entry taken again asks for more picks in the same choice, those made before stay
internal static class PickAdditions
{
    public static bool KeepEarlier(JsonNode before, JsonNode? selection)
    {
        var left = ChoiceChanges.PicksOf(selection).ToList();
        return ChoiceChanges.PicksOf(before) is { Count: > 0 } earlier && earlier.All(left.Remove);
    }

    public static bool IsEnlarged(JsonElement choice, JsonNode before, JsonElement beforeLevel) =>
        MostOf(choice) > Math.Max(MostOf(beforeLevel), ChoiceChanges.PickCount(before));

    // Zero for a choice that was not offered
    private static int MostOf(JsonElement choice) =>
        choice.ValueKind == JsonValueKind.Object && PluginTexts.String(choice, "type") == "pick"
            ? WorkflowChoiceReader.CountOf(choice).Max
            : 0;
}
