using System.Net;
using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Compendium;

public sealed class EntryRelationApiTests : IDisposable
{
    private const string Grafter = "glass-orchard:craft:grafter";

    private static readonly string Fixture =
        Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "glass-orchard", "dist");

    private static readonly string Almanac =
        Path.Combine(Repository.Root, "tooling", "verify", "fixtures", "content-packs", "glass-orchard-almanac", "pack.json");

    private readonly DirectoryInfo _bundles = Directory.CreateTempSubdirectory("rule-plugins-");

    public void Dispose() => _bundles.Delete(recursive: true);

    [Fact]
    public async Task AReaderFollowsTheRelationsOfEntriesAsFarAsTheirBooksAllow()
    {
        await using var factory = await StartWithGlassOrchardAsync();
        using var administrator = factory.CreateAdministratorClient();
        var (status, body) = await administrator.UploadPackageAsync(
            ContentPackArchive.Of(("pack.json", await File.ReadAllBytesAsync(Almanac, TestContext.Current.CancellationToken))));
        Assert.True(status == HttpStatusCode.OK, body.ToString());
        using var reader = factory.CreateClientFor(Guid.NewGuid().ToString());

        var response = await reader.GraphQLAsync(
            """
            fragment Relations on CompendiumEntry {
              id
              relations { key facet label totalCount values { label entryId } list { type facet value } }
            }
            query($ids: [String!]!) {
              compendiumEntriesByIds(ids: $ids, locale: "de") { ...Relations }
              compendiumEntries(systemId: "glass-orchard", first: 200) { edges { node { ...Relations } } }
              compendiumFilters(systemId: "glass-orchard", type: "spell") { facets { key isMain values { value label count } } }
            }
            """,
            new { ids = new[] { Grafter } });

        Assert.False(response.TryGetProperty("errors", out var errors), errors.ToString());
        var data = response.GetProperty("data");
        var grafter = Assert.Single(data.GetProperty("compendiumEntriesByIds").EnumerateArray()).GetProperty("relations");
        var charms = grafter[0];
        Assert.Equal(("spell.crafts", "Zauberwerke", 14), Summary(charms));
        Assert.Equal(JsonValueKind.Null, charms.GetProperty("facet").ValueKind);
        Assert.Empty(charms.GetProperty("values").EnumerateArray());
        Assert.Equal(
            ("spell", "crafts", Grafter),
            (charms.GetProperty("list").GetProperty("type").GetString(),
                charms.GetProperty("list").GetProperty("facet").GetString(),
                charms.GetProperty("list").GetProperty("value").GetString()));
        Assert.Equal(("path.craft", "Pfade", 2), Summary(grafter[1]));
        Assert.Equal(
            ["Spalier", "Wurzelstock"],
            grafter[1].GetProperty("values").EnumerateArray().Select(value => value.GetProperty("label").GetString()));

        var listed = data.GetProperty("compendiumEntries").GetProperty("edges").EnumerateArray()
            .Single(edge => edge.GetProperty("node").GetProperty("id").GetString() == "glass-orchard:spell:honey-light")
            .GetProperty("node").GetProperty("relations");
        Assert.Equal(
            ["Grafter", "Beekeeper"],
            listed[0].GetProperty("values").EnumerateArray().Select(value => value.GetProperty("label").GetString()));

        var facet = data.GetProperty("compendiumFilters").GetProperty("facets")[0];
        Assert.Equal(("crafts", true), (facet.GetProperty("key").GetString(), facet.GetProperty("isMain").GetBoolean()));
        Assert.Equal(
            [("Beekeeper", 2), ("Grafter", 14)],
            facet.GetProperty("values").EnumerateArray()
                .Select(value => (value.GetProperty("label").GetString()!, value.GetProperty("count").GetInt32())));
    }

    [Fact]
    public async Task UnlistedEntriesLeaveTheDefaultListButNotSearchFiltersAndLinks()
    {
        await using var factory = await StartWithGlassOrchardAsync();
        using var reader = factory.CreateClientFor(Guid.NewGuid().ToString());

        var response = await reader.GraphQLAsync(
            """
            fragment Names on CompendiumEntriesConnection { edges { node { name } } }
            query($collective: [String!]!) {
              listed: compendiumEntries(systemId: "glass-orchard", types: ["lantern"], hideUnlisted: true) { ...Names }
              filtered: compendiumEntries(
                systemId: "glass-orchard", types: ["lantern"], facets: [{ key: "glow", values: ["moss"] }], hideUnlisted: true
              ) { ...Names }
              found: compendiumEntries(systemId: "glass-orchard", search: "lantern +", hideUnlisted: true) { ...Names }
              everything: compendiumEntries(systemId: "glass-orchard", types: ["lantern"]) { ...Names }
              compendiumFilters(systemId: "glass-orchard") { types { type count listedCount } }
              compendiumEntriesByIds(ids: $collective) { relations { label values { label } } }
            }
            """,
            new { collective = new[] { "glass-orchard:lantern:orchard-lantern" } });

        Assert.False(response.TryGetProperty("errors", out var errors), errors.ToString());
        var data = response.GetProperty("data");
        string?[] NamesOf(string alias) =>
        [
            .. data.GetProperty(alias).GetProperty("edges").EnumerateArray()
                .Select(edge => edge.GetProperty("node").GetProperty("name").GetString()),
        ];
        Assert.Equal(["Cellar Lantern", "Orchard Lantern"], NamesOf("listed"));
        Assert.Equal(["Cellar Lantern", "Orchard Lantern +2"], NamesOf("filtered"));
        Assert.Equal(["Orchard Lantern +1", "Orchard Lantern +2", "Orchard Lantern +3"], NamesOf("found"));
        Assert.Equal(5, NamesOf("everything").Length);
        var lanterns = data.GetProperty("compendiumFilters").GetProperty("types").EnumerateArray()
            .Single(type => type.GetProperty("type").GetString() == "lantern");
        Assert.Equal((5, 2), (lanterns.GetProperty("count").GetInt32(), lanterns.GetProperty("listedCount").GetInt32()));
        var relation = Assert.Single(data.GetProperty("compendiumEntriesByIds").EnumerateArray()).GetProperty("relations")[0];
        Assert.Equal("Variants", relation.GetProperty("label").GetString());
        Assert.Equal(
            NamesOf("found"), relation.GetProperty("values").EnumerateArray().Select(value => value.GetProperty("label").GetString()));
    }

    private async Task<ApiFactory> StartWithGlassOrchardAsync()
    {
        var target = Path.Combine(_bundles.FullName, "glass-orchard");
        foreach (var file in Directory.GetFiles(Fixture, "*", SearchOption.AllDirectories))
        {
            var copy = Path.Combine(target, Path.GetRelativePath(Fixture, file));
            Directory.CreateDirectory(Path.GetDirectoryName(copy)!);
            File.Copy(file, copy);
        }

        var factory = new ApiFactory { PackPath = string.Empty, BundlePath = _bundles.FullName };
        await factory.InitializeAsync();

        return factory;
    }

    private static (string?, string?, int) Summary(JsonElement relation) =>
        (relation.GetProperty("key").GetString(), relation.GetProperty("label").GetString(), relation.GetProperty("totalCount").GetInt32());
}
