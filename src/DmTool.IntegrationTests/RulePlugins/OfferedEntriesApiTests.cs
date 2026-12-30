using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class OfferedEntriesApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Book = "reed-ferry:ferry-almanac";

    [Fact]
    public async Task RefusesAnEntryOfAContentPackThatThePluginLocksByItsData()
    {
        await factory.InstallFolderAsync(
            Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/plugins/reed-ferry/dist"),
            "manifest.json", "system.js", "pack.json");
        await factory.InstallFolderAsync(
            Path.Combine(Repository.Root, "tooling/verify/fixtures/content-packs/reed-ferry-almanac"), "pack.json");
        using var player = await factory.CreateGameMasterAsync(isAdministrator: false, Book);
        var campaign = await player.CreateCampaignAsync("reed-ferry");
        var id = await BookClient.StartCharacterAsync(player, player, campaign, "without an owner");

        // Nothing locks an entry that is not offered, the server refuses the entry itself
        Assert.Contains("not available", await FinishAsync(player, id, "tide-drumming"), StringComparison.Ordinal);

        await player.SwitchCampaignBookAsync("unlockCampaignBook", campaign, Book);

        Assert.Equal("This tongue needs a reach of 3.", await FinishAsync(player, id, "tide-drumming"));
        Assert.Null(await FinishAsync(player, id, "lamp-code"));
    }

    private static async Task<string?> FinishAsync(HttpClient client, string id, string tongue)
    {
        var state = new JsonObject
        {
            ["systemId"] = "reed-ferry",
            ["level"] = 1,
            ["values"] = new JsonObject(),
            ["choices"] = new JsonObject
            {
                ["reed-ferry:crew:pole#tongues"] = new JsonObject { ["entries"] = new JsonArray($"reed-ferry:tongue:{tongue}") },
                ["reed-ferry:crew:pole#river-lore"] = new JsonObject { ["options"] = new JsonArray("fords") },
            },
            ["entries"] = new JsonArray(new JsonObject { ["id"] = "reed-ferry:crew:pole" }),
        };
        var result = await client.GraphQLAsync(
            """
            mutation($draft: SaveCharacterDraftInput!, $id: ID!) {
              saveCharacterDraft(input: $draft) { errors { ... on Error { message } } }
              completeCharacterWorkflow(input: { id: $id }) { errors { ... on Error { message } } }
            }
            """,
            new { id, draft = new { id, stepId = "review", state = state.ToJsonString(), name = "Mira" } });
        var refusals = result.GetProperty("data").EnumerateObject()
            .Select(mutation => mutation.Value.GetProperty("errors"))
            .Where(errors => errors.ValueKind != JsonValueKind.Null)
            .SelectMany(errors => errors.EnumerateArray())
            .Select(error => error.GetProperty("message").GetString()!)
            .ToList();

        return refusals.FirstOrDefault();
    }
}
