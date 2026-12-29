using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

// Names the choices that a change took away, so read their definitions before it
internal sealed class FallenChoices(IReadOnlyDictionary<string, JsonElement> before)
{
    public static async Task<FallenChoices> OfAsync(CharacterWorkflowContext context)
    {
        var known = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        foreach (var step in context.Workflow.Steps)
        {
            foreach (var choice in PluginTexts.Items(JsonSerializer.SerializeToElement(new { step.Choices }), "Choices"))
            {
                known.TryAdd($"{context.Workflow.Id}#{PluginTexts.String(choice, "id")}", choice);
            }
        }

        foreach (var traced in await CharacterTrace.OfAsync(context.State(), context.FindAsync))
        {
            foreach (var (key, choice) in traced.Choices)
            {
                known.TryAdd(key, choice);
            }
        }

        return new FallenChoices(known);
    }

    public async Task<IReadOnlyList<FallenChoiceResponse>> ResponsesAsync(CharacterWorkflowContext context)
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
