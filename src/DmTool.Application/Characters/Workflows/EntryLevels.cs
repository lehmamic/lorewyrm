using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using DmTool.Application.RulePlugins;

namespace DmTool.Application.Characters.Workflows;

// Twin of entry-levels.ts of the plugin API, both run fixtures/trace-cases.json
internal sealed partial record EntryLevels(
    string Workflow,
    string Choice,
    PluginEntryFilter Entries,
    PluginEntryFilter? CharacterLevel,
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
                    PluginTexts.Field(declared, "characterLevel") is { } ofCharacter
                        ? PluginEntryFilter.Parse(ofCharacter)
                        : null,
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

    public bool Matches(string id, JsonElement? entry) => Matches(Entries, id, entry);

    public bool HasCharacterLevel(string id, JsonElement? entry) =>
        CharacterLevel is { } filter && Matches(filter, id, entry);

    // An entry of a closed book is not found, but its id still names the type, so it keeps its levels
    private static bool Matches(PluginEntryFilter filter, string id, JsonElement? entry) =>
        entry is { } found
            ? filter.Matches(
                found.GetProperty("id").GetString()!,
                found.GetProperty("type").GetString()!,
                PluginTexts.Strings(found, "tags"))
            : filter.Types?.Contains(id.Split(':').ElementAtOrDefault(1) ?? "", StringComparer.Ordinal) == true;

    public JsonElement AsLater(JsonElement entry)
    {
        var later = JsonObject.Create(entry)!;
        later["grants"] = List([.. KeptGrants(entry), .. Instead(entry, "grants", RulePluginSchemas.Grant)]);
        later["choices"] = List([.. KeptChoices(entry), .. Instead(entry, "choices", RulePluginSchemas.Choice)]);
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

    // No import checks the data of an entry, so what is no grant or choice is left out here
    private IEnumerable<JsonElement> Instead(JsonElement entry, string list, string definition) =>
        InsteadPath is { } path
        && PluginTexts.Field(entry, "data") is { } data
        && PluginTexts.At(data, path) is { } instead
        && PluginTexts.Field(instead, list) is { ValueKind: JsonValueKind.Array } items
            ? items.EnumerateArray().Where(item => RulePluginSchemas.Errors(definition, item).Count == 0)
            : [];

    private static JsonArray List(IEnumerable<JsonElement> items) =>
        new([.. items.Select(item => (JsonNode?)JsonObject.Create(item))]);

    [GeneratedRegex("@[0-9]+#")]
    private static partial Regex LevelOfKey();
}
