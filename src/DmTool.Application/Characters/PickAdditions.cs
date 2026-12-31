using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.RulePlugins;

namespace DmTool.Application.Characters;

internal static class PickAdditions
{
    public static bool KeepEarlier(JsonNode before, JsonNode? selection, IEnumerable<string> closed)
    {
        var left = ChoiceChanges.PicksOf(selection).ToList();
        return ChoiceChanges.PicksOf(before).Where(id => !closed.Contains(id)).All(left.Remove);
    }

    public static bool IsEnlarged(JsonElement choice, JsonNode before, JsonElement beforeLevel) =>
        MostOf(choice) > Math.Max(MostOf(beforeLevel), ChoiceChanges.PickCount(before));

    private static int MostOf(JsonElement choice) =>
        choice.ValueKind == JsonValueKind.Object && PluginTexts.String(choice, "type") == "pick"
            ? WorkflowChoiceReader.CountOf(choice).Max
            : 0;
}
