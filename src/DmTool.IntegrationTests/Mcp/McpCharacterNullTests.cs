using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.Mcp;

// An agent can send null anywhere, it gets a reason instead of a broken call
public sealed class McpCharacterNullTests(SharedApi factory) : IAsyncLifetime
{
    private readonly HttpClient _player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Nil");

    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync("reed-ferry");

    public ValueTask DisposeAsync()
    {
        _player.Dispose();
        return ValueTask.CompletedTask;
    }

    [Theory]
    [InlineData("""{"choices":[null]}""", "choices")]
    [InlineData("""{"choices":[{"key":null}]}""", "choices")]
    [InlineData("""{"choices":[{"key":"reed-ferry:crew:pole#tongues","options":[null]}]}""", "choices")]
    [InlineData("""{"choices":[{"key":"reed-ferry:crew:pole#tongues","entries":[null]}]}""", "choices")]
    [InlineData("""{"entries":[null]}""", "entries")]
    [InlineData("""{"entries":[{"id":null}]}""", "entries")]
    [InlineData("""{"purchases":[null]}""", "purchases")]
    [InlineData("""{"purchases":[{"entryId":null,"quantity":1}]}""", "purchases")]
    [InlineData("""{"texts":{"motto":null}}""", "texts")]
    public async Task ANullInAStepChangeIsRefusedWithItsField(string changes, string field)
    {
        var id = await _player.CreateCharacterAsync("reed-ferry");
        var arguments = JsonNode.Parse(changes)!.AsObject();
        arguments["characterId"] = id;
        arguments["stepId"] = "crew";

        var refused = await _player.RefusedAsync("change_character_workflow_step", arguments);

        Assert.Contains($"'{field}' holds null", refused, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ANullLocaleIsEnglish()
    {
        var id = await _player.CreateCharacterAsync("reed-ferry");

        var step = await _player.ToolAsync(
            "get_character_workflow_step", new JsonObject { ["characterId"] = id, ["locale"] = null });
        var list = await _player.ToolAsync(
            "list_character_workflows", new JsonObject { ["characterId"] = id, ["locale"] = null });
        var changed = await _player.ToolAsync(
            "change_character_workflow_step",
            new JsonObject { ["characterId"] = id, ["stepId"] = "app.name", ["name"] = "Nil", ["locale"] = null });

        Assert.NotEmpty(step.GetProperty("steps").EnumerateArray());
        Assert.NotEmpty(list.GetProperty("workflows").EnumerateArray().Concat([list.GetProperty("open")]));
        Assert.Equal("app.name", changed.GetProperty("stepId").GetString());
    }

    [Theory]
    [InlineData("change_character_play", """{"noteGroups":{"diary":null}}""")]
    [InlineData("change_character_play", """{"resources":{"hitPoints":null}}""")]
    [InlineData("change_character_play", """{"conditions":{"reed-ferry:x:y":null}}""")]
    [InlineData("change_character_item", """{"itemId":"a","states":{"lit":null}}""")]
    [InlineData("change_character_item", """{"itemId":null}""")]
    [InlineData("remove_character_item", """{"itemId":null}""")]
    [InlineData("add_character_item", """{"entryId":null,"name":null}""")]
    public async Task ANullInAPlayToolIsRefusedWithAReason(string tool, string changes)
    {
        var id = await _player.CreateCharacterAsync("reed-ferry");
        await _player.ChangeStepAsync(id, "app.name", new { name = "Nil" });
        await _player.ChangeStepAsync(id, "crew", new { entries = new[] { new { id = "reed-ferry:crew:pole" } } });
        await _player.FillWorkflowAsync(id);
        await _player.ToolAsync("complete_character_workflow", new { characterId = id });
        var arguments = JsonNode.Parse(changes)!.AsObject();
        arguments["characterId"] = id;

        var refused = await _player.RefusedAsync(tool, arguments);

        // Without the colon the answer is the generic one that says nothing
        Assert.StartsWith($"An error occurred invoking '{tool}': ", refused, StringComparison.Ordinal);
    }
}
