using System.Text.Json;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class PartyCharacterApiTests(SharedApi factory) : IAsyncLifetime
{
    private const string ReadCharacter = "query($id: ID!) { character(id: $id) { name play viewerCanEdit draft { stepId } } }";

    private readonly HttpClient _gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
    private readonly HttpClient _owner = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
    private readonly HttpClient _fellow = factory.CreateClientFor(Guid.NewGuid().ToString(), "Ida");
    private readonly HttpClient _stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");

    private string _campaign = "";
    private string _character = "";

    public async ValueTask InitializeAsync()
    {
        _campaign = await _gameMaster.CreateCampaignAsync();
        await factory.JoinAsync(_campaign, _owner);
        await factory.JoinAsync(_campaign, _fellow);
        _character = await _owner.StartCharacterAsync(_campaign);
        await _owner.FinishCharacterAsync(_character);
        await _owner.GraphQLAsync(
            "mutation($input: ChangeCharacterPlayInput!) { changeCharacterPlay(input: $input) { errors { ... on Error { message } } } }",
            new { input = new { id = _character, patch = """{"values":{"xp":20},"notes":"Secret heir","noteGroups":{"bonds":"Secret brother"}}""" } });
    }

    private Guid PlainId => BookClient.ToGuid(_character);

    public ValueTask DisposeAsync()
    {
        _gameMaster.Dispose();
        _owner.Dispose();
        _fellow.Dispose();
        _stranger.Dispose();
        return ValueTask.CompletedTask;
    }

    [Fact]
    public async Task AFellowPlayerReadsTheCharacterWithoutItsNotesOverGraphQLAndMcp()
    {
        foreach (var client in new[] { _owner, _gameMaster })
        {
            Assert.Contains("Secret heir", (await ReadAsync(client)).GetRawText(), StringComparison.Ordinal);
            Assert.Contains("Secret brother", (await ReadWithMcpAsync(client)).GetRawText(), StringComparison.Ordinal);
        }

        var seen = await ReadAsync(_fellow);
        var overMcp = await ReadWithMcpAsync(_fellow);

        Assert.Equal(("Mira", false), (seen.GetProperty("name").GetString(), seen.GetProperty("viewerCanEdit").GetBoolean()));
        Assert.Contains("xp", seen.GetProperty("play").GetString(), StringComparison.Ordinal);
        Assert.False(overMcp.GetProperty("viewerCanEdit").GetBoolean());
        Assert.DoesNotContain("Secret", seen.GetRawText(), StringComparison.Ordinal);
        Assert.DoesNotContain("Secret", overMcp.GetRawText(), StringComparison.Ordinal);
        Assert.Contains("Secret heir", (await ReadPlayAsync(_owner)).GetRawText(), StringComparison.Ordinal);
        var played = await ReadPlayAsync(_fellow);
        Assert.NotEmpty(played.GetProperty("resources").EnumerateArray());
        Assert.DoesNotContain("Secret", played.GetRawText(), StringComparison.Ordinal);
        var listed = Assert.Single((await _fellow.CallToolAsync(
            "list_campaign_characters", new { campaignId = BookClient.ToGuid(_campaign) })).EnumerateArray());
        Assert.Equal(("Gus", false), (listed.GetProperty("ownerName").GetString(), listed.GetProperty("viewerIsOwner").GetBoolean()));

        Assert.Equal(JsonValueKind.Null, (await ReadAsync(_stranger)).ValueKind);
        Assert.True((await _stranger.TryCallToolAsync("get_character", new { characterId = PlainId })).IsError);
    }

    [Fact]
    public async Task EveryChangeOfAFellowPlayerIsRefused()
    {
        var id = _character;
        var before = (await ReadAsync(_owner)).GetRawText();
        const string Fighter = "dnd-2024:class:fighter";
        (string Mutation, object Input)[] changes =
        [
            ("addCharacterAddition", new { id, kindId = "feat", entryId = "dnd-2024:feat:alert" }),
            ("assignCharacter", new { id, campaignId = _campaign }),
            ("changeCharacterAliases", new { id, aliases = new[] { "Mine" } }),
            ("changeCharacterChoice", new { id, key = "create#languages", selection = "{}" }),
            ("changeCharacterChoices", new { id, changes = new[] { new { key = "create#languages", selection = "{}" } } }),
            ("changeCharacterDetails", new { id, changes = Array.Empty<object>() }),
            ("changeCharacterImages", new { id, images = new { } }),
            ("changeCharacterName", new { id, name = "Mine" }),
            ("changeCharacterOwner", new { id, ownerId = (string?)null }),
            ("changeCharacterPlay", new { id, patch = """{"notes":"Mine"}""" }),
            ("changeCharacterStatus", new { id, status = "DEAD" }),
            ("completeCharacterWorkflow", new { id }),
            ("confirmCharacterRuleSystemUpgrade", new { id }),
            ("deleteCharacter", new { id }),
            ("discardCharacterWorkflow", new { id }),
            ("refreshCharacterCalculation", new { id }),
            ("removeCharacterAddition", new { id, entryId = Fighter }),
            ("removeCharacterFromCampaign", new { id }),
            ("restoreCharacter", new { id }),
            ("restoreCharacterAddition", new { id, entryId = Fighter }),
            ("saveCharacterDraft", new { id, stepId = "review", state = CharacterOwnershipApiTests.State }),
            ("startCharacterWorkflow", new { id, workflowId = "level-up" }),
            ("transferCharacter", new { id, campaignId = _campaign }),
        ];

        foreach (var (mutation, input) in changes)
        {
            var result = await _fellow.GraphQLAsync(
                $$"""
                mutation($input: {{char.ToUpperInvariant(mutation[0])}}{{mutation[1..]}}Input!) { {{mutation}}(input: $input) { __typename } }
                """,
                new { input },
                allowErrors: true);

            Assert.True(result.TryGetProperty("errors", out var errors), $"{mutation}: {result.GetRawText()}");
            Assert.Contains("Only the player and the game masters", errors.GetRawText(), StringComparison.Ordinal);
        }

        Assert.Equal(before, (await ReadAsync(_owner)).GetRawText());
    }

    private async Task<JsonElement> ReadAsync(HttpClient client) =>
        (await client.GraphQLAsync(ReadCharacter, new { id = _character })).GetProperty("data").GetProperty("character");

    private async Task<JsonElement> ReadWithMcpAsync(HttpClient client) =>
        await client.CallToolAsync("get_character", new { characterId = PlainId });

    private async Task<JsonElement> ReadPlayAsync(HttpClient client) =>
        await client.CallToolAsync("get_character_play", new { characterId = PlainId });
}
