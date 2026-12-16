using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace DmTool.IntegrationTests.Api;

public sealed class WorldsAndCampaignsTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string CampaignFields = "id name kind world { worldId name } ruleSystem { id name } viewerRole viewerCanDelete";

    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x01];

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task CreatesACampaignInANewWorldAndListsIt()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var campaign = await CreateCampaignAsync(client);

        Assert.Equal("The Sunken Crown", campaign.GetProperty("name").GetString());
        Assert.Equal("GAME_MASTER", campaign.GetProperty("viewerRole").GetString());
        Assert.Equal("dnd-2024", campaign.GetProperty("ruleSystem").GetProperty("id").GetString());

        var lists = await client.GraphQLAsync($"{{ myCampaigns {{ {CampaignFields} }} myWorlds {{ id name }} }}");
        var data = lists.GetProperty("data");
        Assert.Single(data.GetProperty("myCampaigns").EnumerateArray());
        Assert.Equal(
            data.GetProperty("myWorlds")[0].GetProperty("id").GetString(),
            campaign.GetProperty("world").GetProperty("worldId").GetString());
    }

    [Fact]
    public async Task OthersCannotSeeTheCampaign()
    {
        using var owner = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");
        var campaign = await CreateCampaignAsync(owner);
        var id = campaign.GetProperty("id").GetString();

        var result = await stranger.GraphQLAsync(
            "query($id: ID!) { node(id: $id) { id } myCampaigns { id } }", new { id });

        Assert.Equal(JsonValueKind.Null, result.GetProperty("data").GetProperty("node").ValueKind);
        Assert.Empty(result.GetProperty("data").GetProperty("myCampaigns").EnumerateArray());
    }

    [Fact]
    public async Task DeletesAndRestoresACampaign()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = (await CreateCampaignAsync(client)).GetProperty("id").GetString();

        var deleted = await client.GraphQLAsync(
            "mutation($id: ID!) { deleteCampaign(input: { id: $id }) { id errors { __typename } } }", new { id });
        Assert.Equal(id, deleted.GetProperty("data").GetProperty("deleteCampaign").GetProperty("id").GetString());

        var afterDelete = await client.GraphQLAsync("{ myCampaigns { id } }");
        Assert.Empty(afterDelete.GetProperty("data").GetProperty("myCampaigns").EnumerateArray());

        await client.GraphQLAsync("mutation($id: ID!) { restoreCampaign(input: { id: $id }) { campaign { id } } }", new { id });
        var afterRestore = await client.GraphQLAsync("{ myCampaigns { id } }");
        Assert.Single(afterRestore.GetProperty("data").GetProperty("myCampaigns").EnumerateArray());
    }

    [Fact]
    public async Task AWorldWithCampaignsCannotBeDeleted()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var worldId = (await CreateCampaignAsync(client)).GetProperty("world").GetProperty("worldId").GetString();

        var result = await client.GraphQLAsync(
            "mutation($id: ID!) { deleteWorld(input: { id: $id }) { id errors { ... on Error { message } } } }",
            new { id = worldId });

        var payload = result.GetProperty("data").GetProperty("deleteWorld");
        Assert.Equal(JsonValueKind.Null, payload.GetProperty("id").ValueKind);
        Assert.Equal("Move or delete its campaigns first.", payload.GetProperty("errors")[0].GetProperty("message").GetString());
    }

    [Fact]
    public async Task ServesACoverImageOnlyToMembers()
    {
        using var owner = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");

        var upload = await owner.GraphQLAsync(
            "mutation($data: Base64String!) { uploadImage(input: { contentType: \"image/png\", data: $data }) { imageId } }",
            new { data = Convert.ToBase64String(Png) });
        var imageId = upload.GetProperty("data").GetProperty("uploadImage").GetProperty("imageId").GetString();
        await CreateCampaignAsync(owner, imageId);

        var mine = await owner.GetAsync($"/images/{imageId}", Token);
        var theirs = await stranger.GetAsync($"/images/{imageId}", Token);

        Assert.Equal(HttpStatusCode.OK, mine.StatusCode);
        Assert.Equal("image/png", mine.Content.Headers.ContentType?.MediaType);
        Assert.Equal(Png, await mine.Content.ReadAsByteArrayAsync(Token));
        Assert.Equal(HttpStatusCode.NotFound, theirs.StatusCode);
    }

    [Fact]
    public async Task GetCampaignToolReturnsTheRuleSystemAsContext()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        await CreateCampaignAsync(client);
        var list = await client.GraphQLAsync("{ myCampaigns { id } }");
        Assert.Single(list.GetProperty("data").GetProperty("myCampaigns").EnumerateArray());

        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));
        var response = await client.PostAsJsonAsync(
            "/mcp",
            new { jsonrpc = "2.0", id = 1, method = "tools/call", @params = new { name = "list_campaigns", arguments = new { } } },
            Token);
        var body = await response.Content.ReadAsStringAsync(Token);

        Assert.True(response.IsSuccessStatusCode, body);
        Assert.True(body.Contains("dnd-2024") && body.Contains("GameMaster"), body);
        Assert.DoesNotContain("\"isError\":true", body);
    }

    private static async Task<JsonElement> CreateCampaignAsync(HttpClient client, string? coverImageId = null)
    {
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: CreateCampaignInput!) {
              createCampaign(input: $input) { campaign { {{CampaignFields}} } errors { ... on Error { message } } }
            }
            """,
            new
            {
                input = new
                {
                    newWorld = new { kind = "OWN", name = "Aerthos", appearance = new { color = "TEAL" } },
                    kind = "CAMPAIGN",
                    name = "The Sunken Crown",
                    ruleSystemId = "dnd-2024",
                    startLevel = 1,
                    party = new { name = "Lanterns", plannedPlayers = new[] { "Ada" } },
                    rhythm = new { kind = "WEEKLY", slots = new[] { new { day = "FRIDAY", time = "19:00:00", weeks = Array.Empty<string>() } } },
                    appearance = new { color = "AMBER", coverImageId },
                },
            });

        var payload = result.GetProperty("data").GetProperty("createCampaign");
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.ToString());
        return payload.GetProperty("campaign");
    }
}
