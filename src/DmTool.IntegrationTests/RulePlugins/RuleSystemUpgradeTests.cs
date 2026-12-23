using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class RuleSystemUpgradeTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Upgrade =
        """
        mutation($id: ID!) {
          confirmRuleSystemUpgrade(input: { campaignId: $id }) {
            campaign { ruleSystemMajor rulePlugin { version } pendingRuleSystemUpgrade { toVersion } }
            errors { ... on Error { message } }
          }
        }
        """;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AMajorUpgradeIsPendingUntilTheGameMasterConfirmsIt()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await client.CreateCampaignAsync();

        var refused = await client.GraphQLAsync(Upgrade, new { id });
        Assert.Equal(
            "No newer major version of the rule system is installed.",
            refused.GetProperty("data").GetProperty("confirmRuleSystemUpgrade").GetProperty("errors")[0].GetProperty("message").GetString());

        await InstallMajorTwoAsync();

        var pending = await client.GraphQLAsync(
            "query($id: ID!) { campaign(id: $id) { ruleSystemMajor rulePlugin { version } pendingRuleSystemUpgrade { fromVersion toVersion } } }",
            new { id });
        var campaign = pending.GetProperty("data").GetProperty("campaign");
        Assert.Equal(1, campaign.GetProperty("ruleSystemMajor").GetInt32());
        Assert.NotEqual("2.0.0", campaign.GetProperty("rulePlugin").GetProperty("version").GetString());
        Assert.Equal("2.0.0", campaign.GetProperty("pendingRuleSystemUpgrade").GetProperty("toVersion").GetString());

        var confirmed = await client.GraphQLAsync(Upgrade, new { id });

        var upgraded = confirmed.GetProperty("data").GetProperty("confirmRuleSystemUpgrade").GetProperty("campaign");
        Assert.Equal(2, upgraded.GetProperty("ruleSystemMajor").GetInt32());
        Assert.Equal("2.0.0", upgraded.GetProperty("rulePlugin").GetProperty("version").GetString());
        Assert.Equal(JsonValueKind.Null, upgraded.GetProperty("pendingRuleSystemUpgrade").ValueKind);
    }

    private async Task InstallMajorTwoAsync()
    {
        var folder = Path.Combine(AppContext.BaseDirectory, "rule-plugins", "dnd-2024");
        var manifest = JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(folder, "manifest.json"), Token))!;
        manifest["version"] = "2.0.0";

        using var administrator = factory.CreateAdministratorClient();
        var (status, body) = await administrator.UploadPackageAsync(ContentPackArchive.Of(
            ("manifest.json", Encoding.UTF8.GetBytes(manifest.ToJsonString())),
            ("system.js", await File.ReadAllBytesAsync(Path.Combine(folder, "system.js"), Token)),
            ("pack.json", await File.ReadAllBytesAsync(Path.Combine(folder, "pack.json"), Token))));

        Assert.True(status == HttpStatusCode.OK, body.ToString());
    }
}
