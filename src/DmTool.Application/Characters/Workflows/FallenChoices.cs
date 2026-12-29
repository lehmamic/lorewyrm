using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

internal static class FallenChoices
{
    // Runs the change and names the choices it took away, whose definitions may be gone afterwards
    public static async Task<(T Result, IReadOnlyList<FallenChoiceResponse> Fallen)> DuringAsync<T>(
        CharacterWorkflowContext context, Func<Task<T>> change)
    {
        var before = await DefinitionsAsync(context);
        var result = await change();
        return (result, await ResponsesAsync(context, before));
    }

    private static async Task<IReadOnlyDictionary<string, JsonElement>> DefinitionsAsync(CharacterWorkflowContext context)
    {
        var known = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        foreach (var step in context.Workflow.Steps)
        {
            foreach (var choice in PluginTexts.Items(JsonSerializer.SerializeToElement(new { step.Choices }), "Choices"))
            {
                known.TryAdd($"{context.Workflow.Id}#{PluginTexts.String(choice, "id")}", choice);
            }
        }

        foreach (var traced in await context.TraceAsync())
        {
            foreach (var (key, choice) in traced.Choices)
            {
                known.TryAdd(key, choice);
            }
        }

        return known;
    }

    private static async Task<IReadOnlyList<FallenChoiceResponse>> ResponsesAsync(
        CharacterWorkflowContext context, IReadOnlyDictionary<string, JsonElement> before)
    {
        var responses = new List<FallenChoiceResponse>();
        foreach (var (key, selection) in context.Editor.Fallen)
        {
            JsonElement? choice = before.TryGetValue(key, out var found) ? found : null;
            var chosen = JsonSerializer.SerializeToElement(selection);
            var ids = PluginTexts.Strings(chosen, "options")
                .Concat(PluginTexts.Strings(chosen, "entries"))
                .Concat(PluginTexts.Numbers(chosen, "assign").Keys)
                .Concat(PluginTexts.Numbers(chosen, "spend").Keys)
                .Distinct(StringComparer.Ordinal);
            var names = new List<string>();
            foreach (var id in ids)
            {
                var option = PluginTexts.Items(choice, "options").FirstOrDefault(one => PluginTexts.String(one, "id") == id);
                var label = option.ValueKind == JsonValueKind.Object ? PluginTexts.Of(option, "label", context.Locale) : null;
                names.Add(label
                          ?? (id.Contains(':', StringComparison.Ordinal) ? await context.NameOfAsync(id) : context.ValueLabel(id)));
            }

            responses.Add(new FallenChoiceResponse(
                key,
                choice is { } definition ? PluginTexts.Of(definition, "label", context.Locale) ?? key : key,
                names));
        }

        return responses;
    }
}
