using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Mcp;

// A second rule system, so that the tools prove to know none
public sealed class McpFixtureCharacterTests(SharedApi factory) : IAsyncLifetime
{
    private const string Tongues = "reed-ferry:crew:pole#tongues";
    private const string Heron = "reed-ferry:tongue:heron-call";
    private const string Signs = "reed-ferry:tongue:reed-signs";
    private const string Marsh = "reed-ferry:tongue:marsh-cant";
    private const string Bargee = "reed-ferry:tongue:bargee-talk";
    private const string OfTheBook = "reed-ferry:tongue:otter-chant";

    private readonly HttpClient _gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");

    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync("reed-ferry");

    public ValueTask DisposeAsync()
    {
        _gameMaster.Dispose();
        return ValueTask.CompletedTask;
    }

    [Fact]
    public async Task CreatesAndChangesACharacterByTheRulesOfTheCampaign()
    {
        var campaign = await _gameMaster.CreateCampaignAsync("reed-ferry");
        var campaignId = BookClient.ToGuid(campaign);
        var id = (await _gameMaster.ToolAsync("create_campaign_character", new { campaignId }))
            .GetProperty("characterId").GetGuid();
        await _gameMaster.ChangeStepAsync(id, "app.name", new { name = "Sedge" });
        await _gameMaster.ChangeStepAsync(id, "crew", new { entries = new[] { new { id = "reed-ferry:crew:pole" } } });

        var locked = (await _gameMaster.StepAsync(id, "tongues")).Choice(Tongues).GetProperty("options").GetProperty("items")
            .EnumerateArray().Single(option => option.GetProperty("id").GetString() == Heron);
        Assert.False(locked.GetProperty("isAvailable").GetBoolean());
        Assert.Contains(
            "Rare tongues need the permission",
            await RefusedPickAsync(id, Signs, Heron),
            StringComparison.Ordinal);
        Assert.Contains("never share a fire", await RefusedPickAsync(id, Marsh, Bargee), StringComparison.Ordinal);
        Assert.Contains(
            "does not offer the option",
            await RefusedPickAsync(id, "reed-ferry:keepsake:tin-whistle"),
            StringComparison.Ordinal);
        Assert.Contains(
            "takes at most 3", await RefusedPickAsync(id, Signs, Marsh, Bargee, Heron), StringComparison.Ordinal);

        await _gameMaster.GraphQLAsync(
            "mutation($input: ChangeCampaignRuleOptionsInput!) { changeCampaignRuleOptions(input: $input) { campaign { id } } }",
            new { input = new { id = campaign, options = new[] { new { optionId = "rare-tongues", isEnabled = true } } } });
        await _gameMaster.ChangeStepAsync(id, "tongues", Pick(Signs, Heron));
        var done = await _gameMaster.ToolAsync("complete_character_workflow", new { characterId = id });
        Assert.Equal("reach", Assert.Single(done.GetProperty("calculated").EnumerateArray()).GetProperty("key").GetString());

        var workflows = await _gameMaster.ToolAsync("list_character_workflows", new { characterId = id });
        Assert.Contains("change", workflows.GetProperty("workflows").Ids());
        await _gameMaster.ToolAsync("start_character_workflow", new { characterId = id, workflowId = "change" });
        var changed = await _gameMaster.ChangeStepAsync(id, "crew", new { entries = new[] { new { id = "reed-ferry:crew:net" } } });

        var fallen = Assert.Single(changed.GetProperty("fallen").EnumerateArray());
        Assert.Equal(Tongues, fallen.GetProperty("key").GetString());
        Assert.Equal(["Reed signs", "Heron call"], fallen.GetProperty("names").Strings());
    }

    [Fact]
    public async Task RefusesAnOptionOfAClosedBook()
    {
        // The same content as in the addition tests, the classes share the database and the pack of the book
        await factory.ImportBookAsync("reed-ferry", "sample-book", new
        {
            id = OfTheBook,
            type = "tongue",
            schemaVersion = 1,
            name = new { en = "Otter Chant", de = "Ottergesang" },
            description = new { en = "Invented test text.", de = "Erfundener Testtext." },
            sources = new[] { new { source = "sample-book", page = 1 } },
        });
        var id = await _gameMaster.CreateCharacterAsync("reed-ferry");
        await _gameMaster.ChangeStepAsync(id, "crew", new { entries = new[] { new { id = "reed-ferry:crew:pole" } } });

        var offered = (await _gameMaster.StepAsync(id, "tongues")).Choice(Tongues).GetProperty("options").GetProperty("items");
        Assert.DoesNotContain(OfTheBook, offered.Ids());

        Assert.Contains("Otter Chant", await RefusedPickAsync(id, OfTheBook), StringComparison.Ordinal);
        var view = await _gameMaster.StepAsync(id, "tongues");
        Assert.Empty(view.Choice(Tongues).GetProperty("chosen").EnumerateArray());
    }

    private Task<string> RefusedPickAsync(Guid characterId, params string[] tongues) =>
        _gameMaster.RefusedAsync(
            "change_character_workflow_step",
            new { characterId, stepId = "tongues", choices = new[] { new { key = Tongues, entries = tongues } } });

    private static object Pick(params string[] tongues) => new { choices = new[] { new { key = Tongues, entries = tongues } } };
}
