using System.Net;
using System.Text;
using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class InstalledRuleSystemTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Manifest =
        """
        {"id":"chess","version":"1.0.0","api":"1.0","name":{"en":"Chess","de":"Schach"},"languages":["en","de"],"license":"proprietary"}
        """;

    private const string Script =
        "definePlugin({ deriveStats() { return { values: {} }; }, resolveRoll() { return null; } });";

    private const string Pack =
        """
        {"entries":[],"workflows":[{"id":"create","kind":"create","label":{"en":"Create"},
        "steps":[{"id":"review","label":{"en":"Review"},"kind":"review"}]}]}
        """;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ASystemOutsideTheCatalogIsUsableOnceItsPluginIsInstalled()
    {
        using var administrator = factory.CreateAdministratorClient();
        var (status, body) = await administrator.UploadPackageAsync(ContentPackArchive.Of(
            ("manifest.json", Encoding.UTF8.GetBytes(Manifest)),
            ("system.js", Encoding.UTF8.GetBytes(Script)),
            ("pack.json", Encoding.UTF8.GetBytes(Pack))));
        Assert.True(status == HttpStatusCode.OK, body.ToString());

        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var created = await client.GraphQLAsync(
            """
            mutation($world: CreateWorldInput!, $campaign: CreateCampaignInput!, $character: StartOwnCharacterInput!) {
              createWorld(input: $world) { errors { ... on Error { message } } }
              createCampaign(input: $campaign) { errors { ... on Error { message } } }
              startOwnCharacter(input: $character) { errors { ... on Error { message } } }
            }
            """,
            new
            {
                world = new
                {
                    world = new
                    {
                        kind = "OFFICIAL_SETTING",
                        ruleSystemId = "chess",
                        settingName = "The Board",
                        appearance = new { color = "TEAL" },
                    },
                },
                campaign = new
                {
                    newWorld = new { kind = "OWN", name = "Aerthos", appearance = new { color = "TEAL" } },
                    kind = "CAMPAIGN",
                    name = "The Sunken Crown",
                    ruleSystemId = "chess",
                    startLevel = 1,
                    party = new { plannedPlayers = Array.Empty<string>() },
                    rhythm = new { kind = "BY_ARRANGEMENT", slots = Array.Empty<object>() },
                    appearance = new { color = "AMBER" },
                },
                character = new { ruleSystemId = "chess" },
            });
        Assert.DoesNotContain("message", created.ToString(), StringComparison.Ordinal);

        var data = (await client.GraphQLAsync(
            """
            {
              ruleSystems { id name status }
              myWorlds { settingName ruleSystem { id name } }
              myCampaigns { ruleSystem { id name } }
              myCharacters { ruleSystem { id name } }
            }
            """)).GetProperty("data");

        var system = Assert.Single(data.GetProperty("ruleSystems").EnumerateArray(), IsChess);
        Assert.Equal("ACTIVE", system.GetProperty("status").GetString());
        Assert.Single(
            data.GetProperty("myWorlds").EnumerateArray(),
            world => world.GetProperty("settingName").GetString() == "The Board" && IsChess(world.GetProperty("ruleSystem")));
        Assert.True(IsChess(Assert.Single(data.GetProperty("myCampaigns").EnumerateArray()).GetProperty("ruleSystem")));
        Assert.True(IsChess(Assert.Single(data.GetProperty("myCharacters").EnumerateArray()).GetProperty("ruleSystem")));

        await UploadsAContentPack(administrator);
    }

    private static async Task UploadsAContentPack(HttpClient administrator)
    {
        var sample = SampleContentPack.Load(SampleContentPack.Mausritter);
        var pack = sample.Pack.Replace("mausritter", "chess", StringComparison.Ordinal);

        var (status, body) = await administrator.UploadPackageAsync(
            ContentPackArchive.Of(new SampleContentPack(pack, sample.Images)));

        Assert.True(status == HttpStatusCode.OK, body.ToString());
    }

    private static bool IsChess(JsonElement system) =>
        (system.GetProperty("id").GetString(), system.GetProperty("name").GetString()) == ("chess", "Chess");
}
