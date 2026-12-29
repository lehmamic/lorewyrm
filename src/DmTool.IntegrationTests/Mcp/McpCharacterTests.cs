using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.Mcp;

public sealed class McpCharacterTests(SharedApi factory)
{
    private const string HitPoints = "level-up#hit-points";

    private static readonly Dictionary<string, string[]> Fighter = new()
    {
        ["class"] = ["dnd-2024:class:fighter"],
        ["background"] = ["dnd-2024:background:soldier"],
        ["species"] = ["dnd-2024:species:human"],
        ["create#ability-method"] = ["standard-array"],
    };

    private readonly HttpClient _player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Ada");

    [Fact]
    public async Task CreatesACharacterAndLevelsItUpWithTheFixedValueAndWithARoll()
    {
        var id = await CreateFighterAsync();

        var first = await _player.ToolAsync("get_character_play", new { characterId = id });
        var maximum = Resource(first, "hitPoints").GetProperty("max").GetInt32();

        await _player.ToolAsync("start_character_workflow", new { characterId = id, workflowId = "level-up" });
        await _player.ChangeStepAsync(id, "hit-points", Choose(HitPoints, "average"));
        await _player.FillWorkflowAsync(id);
        var second = await _player.ToolAsync("complete_character_workflow", new { characterId = id });

        Assert.Equal(2, second.GetProperty("level").GetInt32());
        var afterAverage = Resource(second, "hitPoints").GetProperty("max").GetInt32();
        Assert.True(afterAverage > maximum);

        await _player.ToolAsync("start_character_workflow", new { characterId = id, workflowId = "level-up" });
        await _player.ChangeStepAsync(id, "hit-points", Choose(HitPoints, "roll"));
        var roll = (await _player.StepAsync(id, "hit-points")).Choice("level-up#hit-points-roll");
        Assert.Equal("roll", roll.GetProperty("type").GetString());
        var refused = await _player.RefusedAsync(
            "change_character_workflow_step",
            new { characterId = id, stepId = "hit-points", choices = new[] { new { key = "level-up#hit-points-roll", rolls = new[] { 11 } } } });
        Assert.Contains("from 1 to 10", refused, StringComparison.Ordinal);
        await _player.ChangeStepAsync(
            id, "hit-points", new { choices = new[] { new { key = "level-up#hit-points-roll", rolls = new[] { 9 } } } });
        var missing = await _player.RefusedAsync("complete_character_workflow", new { characterId = id });
        Assert.Contains("Fighter Subclass", missing, StringComparison.Ordinal);
        await _player.FillWorkflowAsync(id);
        var third = await _player.ToolAsync("complete_character_workflow", new { characterId = id });

        Assert.Equal(3, third.GetProperty("level").GetInt32());
        // 9 rolled and 1 of Constitution
        Assert.Equal(afterAverage + 10, Resource(third, "hitPoints").GetProperty("max").GetInt32());
    }

    [Fact]
    public async Task EquipsAndTracksAFinishedCharacter()
    {
        var id = await CreateFighterAsync();
        var armorClass = (await _player.ToolAsync("get_character_play", new { characterId = id }))
            .GetProperty("calculated").Number("armorClass");
        var found = await _player.ToolAsync(
            "search_compendium", new { systemId = "dnd-2024", search = "Leather Armor", types = new[] { "armor" } });
        Assert.Contains("dnd-2024:armor:leather", found.GetRawText(), StringComparison.Ordinal);

        var worn = await _player.ToolAsync(
            "add_character_item", new { characterId = id, entryId = "dnd-2024:armor:leather", isEquipped = true });

        var armor = Assert.Single(worn.GetProperty("changed").EnumerateArray(), item => Entry(item) == "dnd-2024:armor:leather");
        Assert.True(armor.GetProperty("isEquipped").GetBoolean());
        var moved = Assert.Single(
            worn.GetProperty("calculated").EnumerateArray(), value => value.GetProperty("key").GetString() == "armorClass");
        Assert.Equal(armorClass, moved.GetProperty("before").GetInt32());
        Assert.NotEqual(armorClass, moved.GetProperty("after").GetInt32());

        var dagger = await _player.ToolAsync(
            "add_character_item", new { characterId = id, entryId = "dnd-2024:weapon:dagger", isEquipped = true });
        Assert.NotEmpty(dagger.GetProperty("attacksAdded").EnumerateArray());
        var daggerId = dagger.GetProperty("changed")[0].GetProperty("id").GetString();
        var dropped = await _player.ToolAsync(
            "change_character_item", new { characterId = id, itemId = daggerId, isEquipped = false });
        Assert.False(dropped.GetProperty("changed")[0].GetProperty("isEquipped").GetBoolean());

        var off = await _player.ToolAsync(
            "change_character_item",
            new { characterId = id, itemId = armor.GetProperty("id").GetString(), isEquipped = false });
        Assert.Contains(off.GetProperty("calculated").EnumerateArray(), value => value.GetProperty("key").GetString() == "armorClass");

        var own = await _player.ToolAsync(
            "add_character_item", new { characterId = id, name = "Lucky button", quantity = 2, note = "From home" });
        var button = own.GetProperty("changed")[0].GetProperty("id").GetString();
        var more = await _player.ToolAsync("change_character_item", new { characterId = id, itemId = button, quantity = 5 });
        Assert.Equal(5, more.GetProperty("changed")[0].GetProperty("quantity").GetInt32());
        var removed = await _player.ToolAsync("remove_character_item", new { characterId = id, itemId = button });
        Assert.Equal("Lucky button", removed.GetProperty("removed")[0].GetProperty("name").GetString());

        await _player.ToolAsync("change_character_play", new
        {
            characterId = id,
            resources = new { hitPoints = 4 },
            values = new Dictionary<string, int?> { ["gold"] = 40 },
            conditions = new Dictionary<string, int> { ["dnd-2024:rule:poisoned"] = 1 },
            notes = "Owes the ferry a favour",
        });
        var sheet = await _player.ToolAsync("get_character_play", new { characterId = id });

        Assert.Equal(4, Resource(sheet, "hitPoints").GetProperty("remaining").GetInt32());
        Assert.Equal(40, sheet.GetProperty("values").Number("gold"));
        Assert.Equal(["dnd-2024:rule:poisoned"], sheet.GetProperty("conditions").Ids());
        Assert.Equal("Owes the ferry a favour", sheet.GetProperty("notes").GetString());

        var cleared = await _player.ToolAsync(
            "change_character_play", new { characterId = id, values = new Dictionary<string, int?> { ["gold"] = null } });
        Assert.False(cleared.GetProperty("changed")[0].TryGetProperty("after", out _));
    }

    [Fact]
    public async Task PagesTheSpellsOfAStep()
    {
        var id = await _player.CreateCharacterAsync("dnd-2024");
        await _player.ChangeStepAsync(id, "class", new { entries = new[] { new { id = "dnd-2024:class:wizard" } } });

        var view = await _player.ToolAsync("get_character_workflow_step", new { characterId = id, stepId = "spells" });

        var cantrips = view.GetProperty("step").GetProperty("choices")[0];
        var key = cantrips.GetProperty("key").GetString();
        var page = (await _player.ToolAsync(
                "get_character_workflow_step", new { characterId = id, stepId = "spells", choiceKey = key, offset = 5, limit = 5 }))
            .Choice(key!).GetProperty("options");
        Assert.Equal(cantrips.GetProperty("options").GetProperty("items").Ids()[5..10], page.GetProperty("items").Ids());
        Assert.True(page.GetProperty("hasMore").GetBoolean());

        var searched = (await _player.StepAsync(id, "spells", key, "fire bolt")).Choice(key!).GetProperty("options");
        Assert.Equal(["dnd-2024:spell:fire-bolt"], searched.GetProperty("items").Ids());
    }

    [Fact]
    public async Task ShortensTheListsOfAStepWithManyOfThem()
    {
        var id = await _player.CreateCharacterAsync("dnd-2024");
        await _player.ChangeStepAsync(id, "class", new { entries = new[] { new { id = "dnd-2024:class:wizard" } } });
        await _player.ChangeStepAsync(id, "background", new { entries = new[] { new { id = "dnd-2024:background:sage" } } });

        var view = await _player.ToolAsync("get_character_workflow_step", new { characterId = id, stepId = "spells" });

        var lists = view.GetProperty("step").GetProperty("choices").EnumerateArray()
            .Select(choice => choice.GetProperty("options"))
            .ToList();
        Assert.Equal(5, lists.Count);
        Assert.All(lists, list => Assert.InRange(list.GetProperty("items").GetArrayLength(), 1, 8));
        Assert.Contains(lists, list => list.GetProperty("hasMore").GetBoolean());
    }

    [Fact]
    public async Task ContinuesADraftOfTheAppAndTheAppADraftOfTheMcp()
    {
        var id = await _player.CreateCharacterAsync("dnd-2024");
        await _player.ChangeStepAsync(id, "class", new { entries = new[] { new { id = "dnd-2024:class:fighter" } } });

        var global = (await _player.GraphQLAsync("{ myCharacters { id } }")).GetProperty("data")
            .GetProperty("myCharacters")[0].GetProperty("id").GetString();
        var draft = (await _player.GraphQLAsync("query($id: ID!) { character(id: $id) { draft { state } } }", new { id = global }))
            .GetProperty("data").GetProperty("character").GetProperty("draft").GetProperty("state").GetString()!;
        var state = JsonNode.Parse(draft)!;
        Assert.Equal("dnd-2024:class:fighter", state["entries"]![0]!["id"]!.GetValue<string>());
        state["entries"]!.AsArray().Add(new JsonObject { ["id"] = "dnd-2024:background:soldier" });
        var saved = await _player.GraphQLAsync(
            "mutation($input: SaveCharacterDraftInput!) { saveCharacterDraft(input: $input) { errors { ... on Error { message } } } }",
            new { input = new { id = global, stepId = "background", state = state.ToJsonString(), name = "Bram" } });
        Assert.DoesNotContain("message", saved.ToString(), StringComparison.Ordinal);

        var view = await _player.StepAsync(id);

        Assert.Equal("Bram", view.GetProperty("name").GetString());
        Assert.Equal("background", view.GetProperty("step").GetProperty("id").GetString());
        Assert.Contains(
            view.GetProperty("step").GetProperty("entries").GetProperty("items").EnumerateArray(),
            item => item.GetProperty("id").GetString() == "dnd-2024:background:soldier" && item.GetProperty("isChosen").GetBoolean());
        await _player.FillWorkflowAsync(id, Fighter);
        Assert.Equal(1, (await _player.ToolAsync("complete_character_workflow", new { characterId = id })).GetProperty("level").GetInt32());
    }

    [Fact]
    public async Task DiscardsALevelUpButNotAnUnfinishedCreation()
    {
        var unfinished = await _player.CreateCharacterAsync("dnd-2024");
        var refused = await _player.RefusedAsync("discard_character_workflow", new { characterId = unfinished });
        Assert.Contains("deleting the character", refused, StringComparison.Ordinal);

        var id = await CreateFighterAsync();
        await _player.ToolAsync("start_character_workflow", new { characterId = id, workflowId = "level-up" });
        await _player.ChangeStepAsync(id, "hit-points", Choose(HitPoints, "average"));

        var discarded = await _player.ToolAsync("discard_character_workflow", new { characterId = id });

        Assert.Equal(1, discarded.GetProperty("level").GetInt32());
        var workflows = await _player.ToolAsync("list_character_workflows", new { characterId = id });
        Assert.False(workflows.TryGetProperty("open", out _));
    }

    private async Task<Guid> CreateFighterAsync()
    {
        var id = await _player.CreateCharacterAsync("dnd-2024");
        await _player.ChangeStepAsync(id, "app.name", new { name = "Mira" });
        await _player.FillWorkflowAsync(id, Fighter);
        var done = await _player.ToolAsync("complete_character_workflow", new { characterId = id });
        Assert.Equal(("Mira", 1), (done.GetProperty("name").GetString(), done.GetProperty("level").GetInt32()));

        return id;
    }

    private static object Choose(string key, params string[] options) => new { choices = new[] { new { key, options } } };

    private static string? Entry(JsonElement item) => item.GetProperty("entryId").GetString();

    private static JsonElement Resource(JsonElement answer, string key) =>
        answer.GetProperty("resources").EnumerateArray().Single(resource => resource.GetProperty("key").GetString() == key);
}
