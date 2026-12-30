using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Compendium;

public sealed class EntryTypeApiTests
{
    private static readonly string Plugin =
        Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "glass-orchard", "dist");

    private static readonly string Almanac =
        Path.Combine(Repository.Root, "tooling", "verify", "fixtures", "content-packs", "glass-orchard-almanac", "pack.json");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AnUploadedPluginNamesAndOrdersTheEntryTypes()
    {
        await using var factory = new ApiFactory { PackPath = string.Empty };
        await factory.InitializeAsync();
        using var administrator = factory.CreateAdministratorClient();

        var (refused, problems) = await administrator.UploadPackageAsync(await PluginArchiveAsync(pack =>
            pack["entryTypes"]!.AsArray()[2]!["icon"]!["path"] = "M4"));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, refused);
        Assert.Contains("entry type 'frost-engine' has an icon that is no valid SVG path data", problems.ToString());

        foreach (var archive in (byte[][])
                 [
                     await PluginArchiveAsync(_ => { }),
                     ContentPackArchive.Of(("pack.json", await File.ReadAllBytesAsync(Almanac, Token))),
                 ])
        {
            var (status, body) = await administrator.UploadPackageAsync(archive);
            Assert.True(status == HttpStatusCode.OK, body.ToString());
        }

        using var reader = factory.CreateClientFor(Guid.NewGuid().ToString());
        var response = await reader.GraphQLAsync(
            """
            query($ids: [String!]!) {
              compendiumFilters(systemId: "glass-orchard") { types { type count typeDefinition } }
              compendiumEntriesByIds(ids: $ids) { restricted typeDefinition }
            }
            """,
            new { ids = new[] { "glass-orchard:craft:lamplighter", "glass-orchard:path:espalier" } });

        Assert.False(response.TryGetProperty("errors", out var errors), errors.ToString());
        var data = response.GetProperty("data");
        Assert.Equal(
            [("spell", "Charm"), ("path", "Path"), ("frost-engine", "Frost engine"), ("craft", "Craft"), ("lantern", "Lantern"), ("rule", "Rule")],
            data.GetProperty("compendiumFilters").GetProperty("types").EnumerateArray()
                .Select(type => (type.GetProperty("type").GetString()!, NameIn(type))));
        Assert.Equal(
            [(true, "Craft"), (false, "Path")],
            data.GetProperty("compendiumEntriesByIds").EnumerateArray()
                .Select(entry => (entry.GetProperty("restricted").GetBoolean(), NameIn(entry))));

        var packs = await administrator.GraphQLAsync(
            "{ contentPacks { packId entryCount types { type count typeDefinition } } }");

        Assert.False(packs.TryGetProperty("errors", out errors), errors.ToString());
        var almanac = packs.GetProperty("data").GetProperty("contentPacks").EnumerateArray()
            .Single(pack => pack.GetProperty("packId").GetString() == "glass-orchard-almanac");
        Assert.Equal(
            [("spell", 1), ("path", 1), ("craft", 1), ("weather-sign", 1)],
            almanac.GetProperty("types").EnumerateArray()
                .Select(type => (type.GetProperty("type").GetString()!, type.GetProperty("count").GetInt32())));
        Assert.Equal(JsonValueKind.Null, almanac.GetProperty("types")[3].GetProperty("typeDefinition").ValueKind);
    }

    private static string NameIn(JsonElement node)
    {
        using var definition = JsonDocument.Parse(node.GetProperty("typeDefinition").GetString()!);
        return definition.RootElement.GetProperty("name").GetProperty("en").GetString()!;
    }

    private static async Task<byte[]> PluginArchiveAsync(Action<JsonNode> change)
    {
        var files = new List<(string, byte[])>();
        foreach (var name in (string[])
            ["manifest.json", "system.js", "compendium/glass-orchard-srd/pack.json", "compendium/glass-orchard-srd/images/moonlit-hills.png"])
        {
            files.Add((name, await File.ReadAllBytesAsync(Path.Combine(Plugin, name), Token)));
        }

        var pack = JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(Plugin, "pack.json"), Token))!;
        change(pack);
        files.Add(("pack.json", Encoding.UTF8.GetBytes(pack.ToJsonString())));

        return ContentPackArchive.Of([.. files]);
    }
}
