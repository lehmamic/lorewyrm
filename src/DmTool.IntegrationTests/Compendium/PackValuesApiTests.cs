using System.Net;
using System.Text;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Packages;

namespace DmTool.IntegrationTests.Compendium;

public sealed class PackValuesApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Pack =
        """
        {
          "manifest": {
            "id": "salt-lamps", "system": "dnd-2024", "version": "1.0.0", "schemaVersion": 1,
            "originalLanguage": "en", "languages": ["en", "de"],
            "sources": [{ "id": "lamp-ledger", "kind": "book", "name": { "en": "Lamp Ledger", "de": "Lampenbuch" },
              "license": "proprietary" }],
            "values": { "lantern.charges": { "label": { "en": "Lantern charges", "de": "Laternenladungen" } } }
          },
          "entries": []
        }
        """;

    [Fact]
    public async Task ARulePluginCarriesTheNamesTheContentPacksOfItsSystemGiveValues()
    {
        using var administrator = factory.CreateAdministratorClient();
        var (status, body) = await administrator.UploadPackageAsync(
            ContentPackArchive.Of(("pack.json", Encoding.UTF8.GetBytes(Pack))));
        Assert.True(status == HttpStatusCode.OK, body.ToString());

        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var data = (await client.GraphQLAsync("{ rulePlugins { systemId packValues } }")).GetProperty("data");

        var plugin = data.GetProperty("rulePlugins").EnumerateArray()
            .Single(candidate => candidate.GetProperty("systemId").GetString() == "dnd-2024");
        var names = JsonNode.Parse(plugin.GetProperty("packValues").GetString()!)!;
        Assert.Equal("Lantern charges", (string?)names["lantern.charges"]!["label"]!["en"]);
        Assert.Equal("Laternenladungen", (string?)names["lantern.charges"]!["label"]!["de"]);
    }
}
