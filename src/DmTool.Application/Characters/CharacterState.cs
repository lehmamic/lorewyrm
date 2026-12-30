using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Characters;

internal static class CharacterState
{
    private const string Level = "level";
    private const string StartLevel = "startLevel";
    private const string Choices = "choices";
    private const string Entries = "entries";
    private const string CharacterDetailsField = "details";
    private const int FirstLevel = 1;

    // A plugin that guides through the levels starts at the first one, for every other the first draft has the wanted level
    public static string ForCreation(RuleSystemId systemId, int startLevel, RulePlugin plugin)
    {
        if (plugin.Manifest.MaxStartLevel <= FirstLevel)
        {
            return New(systemId, startLevel, plugin.Pack);
        }

        var state = New(systemId, FirstLevel, plugin.Pack);
        var guided = Math.Min(startLevel, plugin.Manifest.MaxStartLevel);
        return guided > FirstLevel ? With(state, character => character[StartLevel] = guided) : state;
    }

    public static string New(RuleSystemId systemId, int level, string pack)
    {
        var values = new JsonObject();
        using var document = JsonDocument.Parse(pack);
        if (document.RootElement.TryGetProperty("values", out var definitions))
        {
            foreach (var definition in definitions.EnumerateObject())
            {
                if (definition.Value.TryGetProperty("default", out var value))
                {
                    values[definition.Name] = value.GetInt32();
                }
            }
        }

        return new JsonObject
        {
            ["systemId"] = systemId.Value,
            [Level] = level,
            ["values"] = values,
            [Choices] = new JsonObject(),
            [Entries] = new JsonArray(),
        }.ToJsonString();
    }

    public static string ForWorkflow(string state, PluginWorkflow workflow)
    {
        var character = JsonNode.Parse(state)!.AsObject();
        if (workflow.Kind == PluginWorkflow.Advance)
        {
            var level = character[Level]?.GetValue<int>() ?? 0;
            KeepChoices(character, workflow, level);
            character[Level] = level + 1;
        }
        else
        {
            ReleaseChoices(character, workflow);
        }

        return character.ToJsonString();
    }

    public static string KeptOf(string finished, PluginWorkflow workflow)
    {
        var choices = JsonNode.Parse(finished)![Choices]!.AsObject();
        if (workflow.Kind == PluginWorkflow.Advance)
        {
            foreach (var key in ChoiceKeys(choices, workflow.Id))
            {
                choices.Remove(key);
            }
        }

        // The entries the workflow starts with, so earlier picks of its own choices count as kept entries
        var entries = JsonNode.Parse(ForWorkflow(finished, workflow))![Entries]!.AsArray();

        return new JsonObject
        {
            [Choices] = choices.DeepClone(),
            [Entries] = new JsonArray([.. entries.Select(entry => entry!["id"]!.DeepClone())]),
        }.ToJsonString();
    }

    public static int LevelOf(string? state) =>
        state is null ? 0 : JsonNode.Parse(state)![Level]?.GetValue<int>() ?? 0;

    public static int StartLevelOf(string state) =>
        JsonNode.Parse(state)![StartLevel]?.GetValue<int>() ?? FirstLevel;

    public static IReadOnlyDictionary<string, int> ValuesOf(string state) =>
        JsonNode.Parse(state)!["values"]!.AsObject()
            .ToDictionary(value => value.Key, value => value.Value!.GetValue<int>(), StringComparer.Ordinal);

    public static void KeepStartLevel(string before, JsonObject migrated)
    {
        if (JsonNode.Parse(before)![StartLevel] is { } startLevel)
        {
            migrated[StartLevel] = startLevel.DeepClone();
        }
    }

    public static void EnsureIsOn(string state, int? level)
    {
        if (level is { } expected && expected != LevelOf(state))
        {
            throw new InvalidInputException(
                $"The character is on level {LevelOf(state)} by now, not on level {expected}. Load it again and go on there.");
        }
    }

    // Carries what was chosen on a level from the base it was chosen on to another one
    public static string Rebase(string chosen, string from, string to, PluginWorkflow workflow)
    {
        var sent = JsonNode.Parse(chosen)!.AsObject();
        var before = JsonNode.Parse(from)!.AsObject();
        return With(to, character =>
        {
            var isNew = NewIn(character[Entries]!.AsArray(), before[Entries]!.AsArray());
            var outdated = CarryChoices(sent, before, character, isNew, $"{workflow.Id}#{workflow.LevelChoice}");
            CarryValues(ValuesOf(chosen), ValuesOf(from), character["values"]!.AsObject(), outdated);
            CarryData(sent["data"] as JsonObject, before["data"] as JsonObject, character);

            var left = before[Entries]!.AsArray().Select(entry => entry!).ToList();
            var added = sent[Entries]!.AsArray().Select(entry => entry!)
                .Where(entry => !Take(left, entry))
                .Where(entry => (string?)entry["as"] == CharacterShop.PurchasedRole || !isNew((string)entry["id"]!))
                .ToList();
            character[Entries] = new JsonArray(
            [
                .. character[Entries]!.AsArray().Select(entry => entry!).Where(entry => !Take(left, entry))
                    .Concat(added)
                    .Select(entry => entry.DeepClone()),
            ]);
        });
    }

    public static IEnumerable<string> WrittenTargets(JsonNode? selection) =>
    [
        .. selection?["rolls"] is null ? [] : (selection["assign"] as JsonObject)?.Select(part => part.Key) ?? [],
        .. (selection?["spend"] as JsonObject)?.Select(part => part.Key) ?? [],
    ];

    public static JsonElement Read(string state, RuleSystemId systemId)
    {
        var character = Parse(state);
        var errors = RulePluginSchemas.Errors(RulePluginSchemas.CharacterDraft, character);
        if (errors.Count > 0)
        {
            throw new InvalidInputException($"The character is not valid: {string.Join("; ", errors)}.");
        }

        systemId.EnsureSameSystem(character);
        return character;
    }

    public static void EnsureFitsWorkflow(
        JsonElement state, string draft, string? finished, PluginWorkflow workflow)
    {
        var sent = JsonObject.Create(state)!;
        if (sent.ContainsKey(CharacterPlay.Property))
        {
            throw new InvalidInputException("Play values are not part of the choices of a character.");
        }

        if (sent.ContainsKey(CharacterAdditions.Property))
        {
            throw new InvalidInputException("Additions are not part of the choices of a character.");
        }

        if (!JsonNode.DeepEquals(sent[Level], JsonNode.Parse(draft)![Level]))
        {
            throw new InvalidInputException("The level of a character changes only with its workflow.");
        }

        if (!JsonNode.DeepEquals(sent[StartLevel], JsonNode.Parse(draft)![StartLevel]))
        {
            throw new InvalidInputException("The start level of a character does not change.");
        }

        if (workflow.Kind != PluginWorkflow.Advance || finished is null)
        {
            return;
        }

        var start = JsonNode.Parse(ForWorkflow(finished, workflow))!.AsObject();
        var choices = sent[Choices]!.AsObject();
        if (start[Choices]!.AsObject().Any(choice =>
                choices.TryGetPropertyValue(choice.Key, out var selection)
                && !JsonNode.DeepEquals(choice.Value, selection)))
        {
            throw new InvalidInputException("Earlier choices of a character do not change in this workflow.");
        }

        // Purchases change where there is a shop, CharacterStepCheck judges them when the workflow is finished
        var entries = sent[Entries]!.AsArray();
        if (start[Entries]!.AsArray()
            .Where(entry => (string?)entry!["as"] != CharacterShop.PurchasedRole)
            .Any(entry => !entries.Any(kept => JsonNode.DeepEquals(entry, kept))))
        {
            throw new InvalidInputException("Earlier options of a character stay in this workflow.");
        }
    }

    private static string With(string state, Action<JsonObject> change)
    {
        var character = JsonNode.Parse(state)!.AsObject();
        change(character);
        return character.ToJsonString();
    }

    // Returns the values whose choice has to be made again, because it was made on another value
    private static HashSet<string> CarryChoices(
        JsonObject sent, JsonObject before, JsonObject character, Func<string, bool> isNew, string levelChoice)
    {
        var values = character["values"]!.AsObject();
        var former = before["values"]!.AsObject();
        var choices = character[Choices]!.AsObject();
        var made = before[Choices]!.AsObject();
        var outdated = new HashSet<string>(StringComparer.Ordinal);
        foreach (var (key, value) in ChangesOf(sent[Choices]!.AsObject(), made))
        {
            if (choices.ContainsKey(key) && !made.ContainsKey(key))
            {
                continue;
            }

            var selection = value?.DeepClone();
            var targets = WrittenTargets(selection).ToList();
            if (targets.Exists(target => !JsonNode.DeepEquals(values[target], former[target])))
            {
                outdated.UnionWith(targets);
                continue;
            }

            if (key != levelChoice && selection?["entries"] is JsonArray picked
                && picked.Any(id => isNew((string)id!)))
            {
                var left = picked.Where(id => !isNew((string)id!)).Select(id => id!.DeepClone()).ToArray();
                if (left.Length == 0)
                {
                    continue;
                }

                selection["entries"] = new JsonArray(left);
            }

            Set(choices, key, selection);
        }

        return outdated;
    }

    // A level raises values, so the raise is carried and not the number
    private static void CarryValues(
        IReadOnlyDictionary<string, int> sent,
        IReadOnlyDictionary<string, int> before,
        JsonObject values,
        IReadOnlySet<string> outdated)
    {
        foreach (var (key, value) in sent.Where(value => !outdated.Contains(value.Key)))
        {
            if (!before.TryGetValue(key, out var start))
            {
                values.TryAdd(key, value);
            }
            else if (value != start)
            {
                values[key] = (values[key]?.GetValue<int>() ?? 0) + value - start;
            }
        }
    }

    private static void CarryData(JsonObject? sent, JsonObject? before, JsonObject character)
    {
        foreach (var (key, value) in ChangesOf(sent, before))
        {
            var data = ObjectIn(character, "data");
            if (key != CharacterDetailsField)
            {
                Set(data, key, value);
                continue;
            }

            foreach (var (field, text) in ChangesOf(value as JsonObject, before?[key] as JsonObject))
            {
                Set(ObjectIn(data, key), field, text);
            }
        }
    }

    private static IEnumerable<(string Key, JsonNode? Value)> ChangesOf(JsonObject? sent, JsonObject? before) =>
        (sent?.Select(field => field.Key) ?? [])
            .Union(before?.Select(field => field.Key) ?? [], StringComparer.Ordinal)
            .Select(key => (key, sent?[key]))
            .Where(field => !JsonNode.DeepEquals(field.Item2, before?[field.key]));

    private static JsonObject ObjectIn(JsonObject parent, string key)
    {
        if (parent[key] is not JsonObject child)
        {
            parent[key] = child = [];
        }

        return child;
    }

    private static void Set(JsonObject fields, string key, JsonNode? value)
    {
        fields.Remove(key);
        if (value is not null)
        {
            fields[key] = value.DeepClone();
        }
    }

    private static Func<string, bool> NewIn(JsonArray entries, JsonArray before)
    {
        var ids = entries.Select(entry => (string)entry!["id"]!).ToHashSet(StringComparer.Ordinal);
        ids.ExceptWith(before.Select(entry => (string)entry!["id"]!));
        return ids.Contains;
    }

    private static bool Take(List<JsonNode> entries, JsonNode wanted)
    {
        var index = entries.FindIndex(entry => JsonNode.DeepEquals(entry, wanted));
        if (index < 0)
        {
            return false;
        }

        entries.RemoveAt(index);
        return true;
    }

    private static string[] ChoiceKeys(JsonObject choices, string workflowId) =>
    [
        .. choices.Select(choice => choice.Key).Where(key => key.StartsWith($"{workflowId}#", StringComparison.Ordinal)),
    ];

    private static void KeepChoices(JsonObject character, PluginWorkflow workflow, int level)
    {
        var choices = character[Choices]!.AsObject();
        foreach (var key in ChoiceKeys(choices, workflow.Id))
        {
            AddPickedEntries(character, choices[key]!, skipsOwned: key == $"{workflow.Id}#{workflow.LevelChoice}");
            choices.Remove(key, out var selection);
            choices[$"{workflow.Id}@{level}{key[workflow.Id.Length..]}"] = selection;
        }
    }

    private static void ReleaseChoices(JsonObject character, PluginWorkflow workflow)
    {
        var choices = character[Choices]!.AsObject();
        foreach (var key in ChoiceKeys(choices, workflow.Id))
        {
            AddPickedEntries(character, choices[key]!, skipsOwned: key == $"{workflow.Id}#{workflow.LevelChoice}");
            choices.Remove(key);
        }
    }

    private static void AddPickedEntries(JsonObject character, JsonNode selection, bool skipsOwned)
    {
        var entries = character[Entries]!.AsArray();
        foreach (var picked in selection["entries"]?.AsArray() ?? [])
        {
            var id = picked!.GetValue<string>();
            if (!skipsOwned || entries.All(entry => (string?)entry!["id"] != id))
            {
                entries.Add(new JsonObject { ["id"] = id });
            }
        }
    }

    private static JsonElement Parse(string state)
    {
        try
        {
            using var document = JsonDocument.Parse(state);
            return document.RootElement.Clone();
        }
        catch (JsonException exception)
        {
            throw new InvalidInputException($"The character is no valid JSON ({exception.Message}).");
        }
    }
}
