using System.Text.Json;
using DmTool.IntegrationTests.Api;

namespace DmTool.IntegrationTests.RulePlugins;

internal static class CampaignClient
{
    public static async Task<string> CreateCampaignAsync(this HttpClient client, string ruleSystemId = "dnd-2024", int startLevel = 1)
    {
        var result = await client.GraphQLAsync(
            """
            mutation($input: CreateCampaignInput!) {
              createCampaign(input: $input) { campaign { id } errors { ... on Error { message } } }
            }
            """,
            new
            {
                input = new
                {
                    newWorld = new { kind = "OWN", name = "Aerthos", appearance = new { color = "TEAL" } },
                    kind = "CAMPAIGN",
                    name = "The Sunken Crown",
                    ruleSystemId,
                    startLevel,
                    party = new { plannedPlayers = Array.Empty<string>() },
                    rhythm = new { kind = "BY_ARRANGEMENT", slots = Array.Empty<object>() },
                    appearance = new { color = "AMBER" },
                },
            });

        var payload = result.GetProperty("data").GetProperty("createCampaign");
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.ToString());
        return payload.GetProperty("campaign").GetProperty("id").GetString()!;
    }
}
