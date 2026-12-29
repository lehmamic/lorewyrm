using System.Text.Json;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.Mcp;

// Builds characters over the MCP as an agent would: it only knows what the tools answer
internal static class McpCharacterClient
{
    // A write answer and a page of options stay well below what would flood an agent
    private const int SmallAnswer = 30_000;

    public static async Task<Guid> CreateCharacterAsync(this HttpClient client, string ruleSystemId) =>
        (await client.ToolAsync("create_character", new { ruleSystemId })).GetProperty("characterId").GetGuid();

    public static async Task<JsonElement> ToolAsync(this HttpClient client, string tool, object arguments)
    {
        var (isError, text) = await client.TryCallToolAsync(tool, arguments);
        Assert.False(isError, $"{tool}: {text}");
        if (tool is not ("get_character" or "get_character_play"))
        {
            Assert.True(text.Length < SmallAnswer, $"{tool} answered {text.Length} characters: {text}");
        }

        return JsonDocument.Parse(text).RootElement.Clone();
    }

    public static async Task<string> RefusedAsync(this HttpClient client, string tool, object arguments)
    {
        var (isError, text) = await client.TryCallToolAsync(tool, arguments);
        Assert.True(isError, $"{tool} was not refused: {text}");

        return text;
    }

    public static Task<JsonElement> StepAsync(
        this HttpClient client, Guid characterId, string? stepId = null, string? choiceKey = null, string? search = null) =>
        client.ToolAsync("get_character_workflow_step", new { characterId, stepId, choiceKey, search, limit = 10 });

    public static Task<JsonElement> ChangeStepAsync(
        this HttpClient client, Guid characterId, string stepId, object changes)
    {
        var arguments = JsonSerializer.SerializeToNode(changes)!.AsObject();
        arguments["characterId"] = characterId;
        arguments["stepId"] = stepId;
        return client.ToolAsync("change_character_workflow_step", arguments);
    }

    public static JsonElement Choice(this JsonElement view, string key) =>
        view.GetProperty("step").GetProperty("choices").EnumerateArray()
            .Single(choice => choice.GetProperty("key").GetString() == key);

    public static string[] Ids(this JsonElement list) =>
        [.. list.EnumerateArray().Select(item => item.GetProperty("id").GetString()!)];

    public static int Number(this JsonElement values, string key) =>
        values.EnumerateArray().Single(value => value.GetProperty("key").GetString() == key)
            .GetProperty("value").GetInt32();

    public static string[] Strings(this JsonElement list) =>
        [.. list.EnumerateArray().Select(item => item.GetString()!)];

    // Takes every step of the open workflow and fills what is missing with what the tools offer first
    public static async Task FillWorkflowAsync(
        this HttpClient client, Guid characterId, IReadOnlyDictionary<string, string[]>? wanted = null)
    {
        wanted ??= new Dictionary<string, string[]>();
        var done = new HashSet<string>(StringComparer.Ordinal);
        while (true)
        {
            var steps = (await client.StepAsync(characterId)).GetProperty("steps");
            var next = steps.Ids().FirstOrDefault(step => step != "app.name" && !done.Contains(step));
            if (next is null)
            {
                return;
            }

            done.Add(next);
            await client.FillStepAsync(characterId, next, wanted);
        }
    }

    public static async Task FillStepAsync(
        this HttpClient client, Guid characterId, string stepId, IReadOnlyDictionary<string, string[]> wanted)
    {
        var view = await client.StepAsync(characterId, stepId);
        var step = view.GetProperty("step");
        if (step.GetProperty("kind").GetString() == "select-entry"
            && !step.GetProperty("entries").GetProperty("items").EnumerateArray()
                .Any(item => item.GetProperty("isChosen").GetBoolean()))
        {
            var id = wanted[stepId][0];
            var found = await client.StepAsync(characterId, stepId, search: NameOf(id));
            Assert.Contains(id, found.GetProperty("step").GetProperty("entries").GetProperty("items").Ids());
            await client.ChangeStepAsync(characterId, stepId, new { entries = new[] { new { id } } });
        }

        for (var round = 0; round < 20; round++)
        {
            view = await client.StepAsync(characterId, stepId);
            var open = view.GetProperty("step").GetProperty("choices").EnumerateArray()
                .FirstOrDefault(choice => choice.GetProperty("missing").GetInt32() > 0);
            if (open.ValueKind == JsonValueKind.Undefined)
            {
                return;
            }

            var key = open.GetProperty("key").GetString()!;
            var change = await client.FillChoiceAsync(characterId, stepId, open, wanted.GetValueOrDefault(key) ?? []);
            var answer = await client.ChangeStepAsync(characterId, stepId, new { choices = new[] { change } });
            Assert.Equal(stepId, answer.GetProperty("stepId").GetString());
        }

        Assert.Fail($"The step {stepId} stays incomplete: {view}");
    }

    private static async Task<object> FillChoiceAsync(
        this HttpClient client, Guid characterId, string stepId, JsonElement choice, string[] wanted)
    {
        var key = choice.GetProperty("key").GetString()!;
        switch (choice.GetProperty("type").GetString())
        {
            case "pick":
                var min = choice.GetProperty("min").GetInt32();
                var picked = choice.GetProperty("chosen").Ids().ToList();
                if (wanted.Length > 0)
                {
                    picked = [.. wanted];
                }
                else
                {
                    var page = (await client.StepAsync(characterId, stepId, key)).Choice(key).GetProperty("options");
                    picked.AddRange(page.GetProperty("items").EnumerateArray()
                        .Where(item => item.GetProperty("isAvailable").GetBoolean() && !item.GetProperty("isChosen").GetBoolean())
                        .Select(item => item.GetProperty("id").GetString()!)
                        .Take(min - picked.Count));
                }

                return choice.GetProperty("takes").Strings().SequenceEqual(["entries"])
                    ? new { key, entries = picked }
                    : new { key, options = picked };
            case "assign":
                var targets = choice.GetProperty("targets").EnumerateArray()
                    .Where(target => target.GetProperty("isAvailable").GetBoolean())
                    .Select(target => target.GetProperty("key").GetString()!);
                var numbers = choice.GetProperty("patterns")[0].EnumerateArray().Select(number => number.GetInt32());
                return new { key, assign = targets.Zip(numbers).ToDictionary(pair => pair.First, pair => pair.Second) };
            default:
                Assert.Fail($"No way to fill {choice}");
                return new { };
        }
    }

    private static string NameOf(string entryId) => entryId[(entryId.LastIndexOf(':') + 1)..].Replace('-', ' ');
}
