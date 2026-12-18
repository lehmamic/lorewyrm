using System.Text.Json;

namespace DmTool.Application.RulePlugins;

internal static class PluginPackReferences
{
    public static IReadOnlyList<string> Errors(JsonElement pack)
    {
        var errors = new List<string>();
        if (pack.TryGetProperty("sheet", out var sheet))
        {
            CheckSheet(sheet, errors);
        }

        var sections = pack.TryGetProperty("sheet", out sheet)
            ? Items(sheet, "sections").Select(Id).ToHashSet(StringComparer.Ordinal)
            : [];
        var workflows = Items(pack, "workflows");
        RequireUnique("workflow", workflows, errors);
        foreach (var workflow in workflows)
        {
            var steps = Items(workflow, "steps");
            RequireUnique($"step of workflow '{Id(workflow)}'", steps, errors);
            foreach (var step in steps)
            {
                RequireUnique(
                    $"field of step '{Id(step)}' of workflow '{Id(workflow)}'",
                    Items(step, "fields"),
                    errors);
            }

            errors.AddRange(Items(workflow, "preview")
                .Select(preview => preview.GetString()!)
                .Where(preview => !sections.Contains(preview))
                .Select(preview => $"workflow '{Id(workflow)}' previews the unknown sheet section '{preview}'"));
        }

        if (workflows.Count(workflow => Text(workflow, "kind") == "create") > 1)
        {
            errors.Add("only one workflow can be of kind create");
        }

        return errors;
    }

    private static void CheckSheet(JsonElement sheet, List<string> errors)
    {
        var tabs = Items(sheet, "tabs");
        var sections = Items(sheet, "sections");
        RequireUnique("sheet tab", tabs, errors);
        RequireUnique("sheet section", sections, errors);

        foreach (var section in sections)
        {
            if (Text(section, "tab") is { } tab && !tabs.Any(item => Id(item) == tab))
            {
                errors.Add($"sheet section '{Id(section)}' is on the unknown tab '{tab}'");
            }

            var fields = Items(section, "fields");
            RequireUnique($"field of sheet section '{Id(section)}'", fields, errors);
            errors.AddRange(fields
                .Where(field => Text(field, "widget") == "pool-roller"
                                && !(field.TryGetProperty("action", out var action) && Text(action, "type") == "pool"))
                .Select(field => $"field '{Id(field)}' of sheet section '{Id(section)}' needs an action of type pool"));
        }
    }

    private static void RequireUnique(string what, IReadOnlyList<JsonElement> items, List<string> errors) =>
        errors.AddRange(items
            .GroupBy(Id, StringComparer.Ordinal)
            .Where(group => group.Count() > 1)
            .Select(group => $"{what} '{group.Key}' is declared twice"));

    private static JsonElement[] Items(JsonElement element, string property) =>
        element.TryGetProperty(property, out var items) ? [.. items.EnumerateArray()] : [];

    private static string Id(JsonElement element) => element.GetProperty("id").GetString()!;

    private static string? Text(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) ? value.GetString() : null;
}
