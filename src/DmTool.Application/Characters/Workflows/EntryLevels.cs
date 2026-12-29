using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace DmTool.Application.Characters.Workflows;

// Twin of entry-levels.ts of the plugin API, both run fixtures/trace-cases.json
internal sealed partial record EntryLevels(
    string Workflow,
    string Choice,
    PluginEntryFilter Entries,
    IReadOnlyList<string> WithoutRoles,
    IReadOnlyList<string> WithoutChoices,
    string? InsteadPath)
{
    public string RunningKey => $"{Workflow}#{Choice}";

    public static EntryLevels? Of(JsonElement pack)
    {
        foreach (var workflow in PluginTexts.Items(pack, "workflows"))
        {
            if (PluginTexts.String(workflow, "kind") == PluginWorkflow.Advance
                && PluginTexts.Field(workflow, "entryLevels") is { } declared)
            {
                var later = PluginTexts.Field(declared, "later");
                return new EntryLevels(
                    PluginTexts.String(workflow, "id")!,
                    PluginTexts.String(declared, "choice")!,
                    PluginEntryFilter.Parse(declared.GetProperty("entries")),
                    PluginTexts.Strings(later, "withoutRoles"),
                    PluginTexts.Strings(later, "withoutChoices"),
                    PluginTexts.String(later, "data"));
            }
        }

        return null;
    }

    public static EntryLevels? Of(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        return Of(document.RootElement);
    }

    public bool IsPick(string key) => LevelOfKey().Replace(key, "#") == RunningKey;

    public bool Matches(JsonElement? entry) =>
        entry is { } found
        && Entries.Matches(
            found.GetProperty("id").GetString()!,
            found.GetProperty("type").GetString()!,
            PluginTexts.Strings(found, "tags"));

    public JsonElement AsLater(JsonElement entry)
    {
        var later = JsonObject.Create(entry)!;
        later["grants"] = List([.. KeptGrants(entry), .. Instead(entry, "grants")]);
        later["choices"] = List([.. KeptChoices(entry), .. Instead(entry, "choices")]);
        if (PluginTexts.Field(entry, "progression") is { } progression)
        {
            var steps = PluginTexts.Items(progression, "steps").Select(step =>
            {
                var kept = JsonObject.Create(step)!;
                kept["grants"] = List(KeptGrants(step));
                kept["choices"] = List(KeptChoices(step));
                return (JsonNode?)kept;
            });
            later["progression"]!["steps"] = new JsonArray([.. steps]);
        }

        return JsonSerializer.SerializeToElement(later);
    }

    private IEnumerable<JsonElement> KeptGrants(JsonElement giving) =>
        PluginTexts.Items(giving, "grants").Where(grant => PluginTexts.String(grant, "type") switch
        {
            "choice" => Keeps(grant.GetProperty("choice")),
            "entry" => KeepsRole(PluginTexts.String(grant, "as")),
            _ => true,
        });

    private IEnumerable<JsonElement> KeptChoices(JsonElement giving) => PluginTexts.Items(giving, "choices").Where(Keeps);

    private bool Keeps(JsonElement choice) =>
        !WithoutChoices.Contains(PluginTexts.String(choice, "id")!, StringComparer.Ordinal)
        && (PluginTexts.String(choice, "type") != "pick" || KeepsRole(PluginTexts.String(choice, "grantAs")));

    private bool KeepsRole(string? role) => role is null || !WithoutRoles.Contains(role, StringComparer.Ordinal);

    private IEnumerable<JsonElement> Instead(JsonElement entry, string list) =>
        InsteadPath is { } path && PluginTexts.Field(entry, "data") is { } data
            ? PluginTexts.Items(PluginTexts.At(data, path), list)
            : [];

    private static JsonArray List(IEnumerable<JsonElement> items) =>
        new([.. items.Select(item => (JsonNode?)JsonObject.Create(item))]);

    [GeneratedRegex("@[0-9]+#")]
    private static partial Regex LevelOfKey();
}
