using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.Testing;
using Microsoft.Extensions.DependencyInjection;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Packages;

public sealed class PackageUploadTests : IAsyncLifetime
{
    private static readonly string Fixture =
        Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "mausritter");

    private static string FixtureApi =>
        JsonNode.Parse(File.ReadAllText(Path.Combine(Fixture, "dist", "manifest.json")))!["api"]!.GetValue<string>();

    private readonly ApiFactory _factory = new() { PackPath = string.Empty };

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await _factory.InitializeAsync();

    public async ValueTask DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task InstallsAPluginWithItsCompendiumPackFromCi()
    {
        using var client = PackagePublisher();

        var (status, body) = await client.UploadPackageAsync(Plugin());

        Assert.True(status == HttpStatusCode.OK, body.ToString());
        Assert.Equal(["kind", "id", "version", "status", "warnings", "details"], body.EnumerateObject().Select(property => property.Name));
        Assert.Equal(("plugin", "mausritter", "9.0.0", "imported"), Summary(body));
        Assert.Empty(body.GetProperty("warnings").EnumerateArray());
        Assert.True(body.GetProperty("details").GetProperty("goldenCases").GetInt32() > 0);
        var pack = Assert.Single(body.GetProperty("details").GetProperty("contentPacks").EnumerateArray());
        Assert.Equal(("mausritter-sample", "imported"), (pack.GetProperty("packId").GetString(), pack.GetProperty("status").GetString()));

        (status, body) = await client.UploadPackageAsync(Plugin());

        Assert.Equal((HttpStatusCode.OK, "unchanged"), (status, body.GetProperty("status").GetString()));
    }

    [Fact]
    public async Task ImportsAContentPackWithTheSameAnswer()
    {
        using var client = _factory.CreateAdministratorClient();

        var (status, body) = await client.UploadPackageAsync(ContentPackArchive.Of(SampleContentPack.Load(SampleContentPack.Dnd)));

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(("contentPack", "dnd-2024-sample", "1.0.0", "imported"), Summary(body));
        Assert.Equal(5, body.GetProperty("details").GetProperty("contentPacks")[0].GetProperty("added").GetInt32());
    }

    [Fact]
    public async Task APluginMakesTheEntriesOfAnInstalledPackFilterable()
    {
        const string facets =
            """[{"type":"item","key":"weight","label":{"en":"Weight"},"values":{"heavy":{"en":"Two paws"}}}]""";
        using var client = _factory.CreateAdministratorClient();
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var pack = JsonNode.Parse(SampleContentPack.Load(SampleContentPack.Mausritter).Pack)!;
        pack["entries"]![0]!["data"] = new JsonObject { ["weight"] = "heavy" };
        await client.UploadPackageAsync(ContentPackArchive.Of(new SampleContentPack(pack.ToJsonString(), new Dictionary<string, byte[]>())));
        var plugin = Plugin(version: "9.2.0", facets: facets);

        var (refused, _) = await player.UploadPackageAsync(plugin);
        await client.UploadPackageAsync(plugin, "?dryRun=true");
        var (facetsBefore, foundBefore) = await FilterAsync();
        var (status, body) = await client.UploadPackageAsync(plugin);
        var (facetsAfter, foundAfter) = await FilterAsync();

        Assert.Equal(HttpStatusCode.Forbidden, refused);
        Assert.Equal(("[]", 0), (facetsBefore, foundBefore));
        Assert.True(status == HttpStatusCode.OK, body.ToString());
        Assert.Contains("Two paws", facetsAfter, StringComparison.Ordinal);
        Assert.Equal(1, foundAfter);

        async Task<(string Facets, int Found)> FilterAsync()
        {
            var data = (await client.GraphQLAsync(
                """
                {
                  compendiumFilters(systemId: "mausritter", type: "item") { facets { label values { value label count } } }
                  compendiumEntries(systemId: "mausritter", facets: [{ key: "weight", values: ["heavy"] }]) { nodes { id } }
                }
                """)).GetProperty("data");
            return (
                data.GetProperty("compendiumFilters").GetProperty("facets").GetRawText(),
                data.GetProperty("compendiumEntries").GetProperty("nodes").GetArrayLength());
        }
    }

    [Fact]
    public async Task RefusesOtherContentUnderTheSameVersion()
    {
        using var client = _factory.CreateAdministratorClient();
        await client.UploadPackageAsync(Plugin());
        var before = await Counts();

        var (status, body) = await client.UploadPackageAsync(Plugin(script => script + "\n"));

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Contains("mausritter@9.0.0", body.GetProperty("problems")[0].GetString(), StringComparison.Ordinal);
        Assert.Equal(before, await Counts());
    }

    [Fact]
    public async Task ANewVersionReplacesTheOldOne()
    {
        using var client = _factory.CreateAdministratorClient();
        await _factory.PublishStudioAsync("0.11.0", FixtureApi);
        await client.UploadPackageAsync(Plugin());

        var (status, body) = await client.UploadPackageAsync(Plugin(version: "9.1.0"));

        Assert.True(status == HttpStatusCode.OK, body.ToString());
        await WaitUntilRemovedAsync("mausritter@9.0.0");
        var data = (await client.GraphQLAsync(
            """{ rulePlugins { id } rulePlugin(systemId: "mausritter", version: "9.0.0") { id } }""")).GetProperty("data");
        Assert.Equal(
            "mausritter@9.1.0",
            Assert.Single(
                data.GetProperty("rulePlugins").EnumerateArray().Select(plugin => plugin.GetProperty("id").GetString()),
                id => id!.StartsWith("mausritter@9.", StringComparison.Ordinal)));
        Assert.Equal("mausritter@9.1.0", data.GetProperty("rulePlugin").GetProperty("id").GetString());

        var before = await Counts();
        (status, body) = await client.UploadPackageAsync(Plugin());
        Assert.Equal((HttpStatusCode.OK, "unchanged"), (status, body.GetProperty("status").GetString()));
        Assert.Contains("mausritter@9.1.0", body.GetProperty("warnings")[0].GetString(), StringComparison.Ordinal);

        (status, _) = await client.UploadPackageAsync(Plugin(script => script + "\n"));
        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Equal(before, await Counts());
    }

    [Fact]
    public async Task ReplacesADevelopmentVersionAndServesTheNewContent()
    {
        const string version = "9.1.0-dev.20261223101500";
        using var client = _factory.CreateAdministratorClient();
        await client.UploadPackageAsync(Plugin(version: version));
        Assert.DoesNotContain("// changed", await InstalledScript(version), StringComparison.Ordinal);
        var before = await Counts();

        var (status, body) = await client.UploadPackageAsync(Plugin(script => script + "\n// changed", version));

        Assert.True(status == HttpStatusCode.OK, body.ToString());
        Assert.Equal(("plugin", "mausritter", version, "updated"), Summary(body));
        Assert.Contains(
            body.GetProperty("warnings").EnumerateArray(),
            warning => warning.GetString()!.Contains("prerelease", StringComparison.Ordinal));
        Assert.EndsWith("// changed", await InstalledScript(version), StringComparison.Ordinal);
        Assert.Equal(before, await Counts());
    }

    [Theory]
    [InlineData("")]
    [InlineData("?dryRun=true")]
    public async Task AFailedGoldenCaseRefusesTheWholePackage(string query)
    {
        using var client = _factory.CreateAdministratorClient();
        var before = await Counts();

        var (status, body) = await client.UploadPackageAsync(
            Plugin(script => "definePlugin({ deriveStats() { return { values: {} }; }, resolveRoll() { return null; } });"), query);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, status);
        Assert.Contains(
            body.GetProperty("problems").EnumerateArray(),
            problem => problem.GetString()!.StartsWith("golden.json: ", StringComparison.Ordinal));
        Assert.Equal(before, await Counts());
    }

    [Fact]
    public async Task ChecksTheSignInTheRoleAndTheContentType()
    {
        using var anonymous = _factory.CreateClient();
        using var user = _factory.CreateClientFor(Guid.NewGuid().ToString());
        using var publisher = PackagePublisher();

        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.UploadPackageAsync(Plugin())).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await user.UploadPackageAsync(Plugin())).Status);
        Assert.Equal(
            HttpStatusCode.UnsupportedMediaType,
            (await publisher.UploadPackageAsync(Plugin(), contentType: "application/json")).Status);
    }

    [Fact]
    public async Task KestrelRefusesAnArchiveAboveTheLimit()
    {
        _factory.UseKestrel(0);
        using var client = _factory.CreateAdministratorClient();
        client.DefaultRequestHeaders.ExpectContinue = true;

        var (status, _) = await client.UploadPackageAsync(new byte[91 * 1024 * 1024]);

        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, status);
    }

    private static (string?, string?, string?, string?) Summary(JsonElement body) =>
        (body.GetProperty("kind").GetString(), body.GetProperty("id").GetString(), body.GetProperty("version").GetString(),
            body.GetProperty("status").GetString());

    private HttpClient PackagePublisher()
    {
        var client = _factory.CreateClientFor(Guid.NewGuid().ToString());
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.RealmRoleHeader, "package-publisher");
        return client;
    }

    private static byte[] Plugin(Func<string, string>? change = null, string version = "9.0.0", string? facets = null)
    {
        var manifest = JsonNode.Parse(File.ReadAllText(Path.Combine(Fixture, "dist", "manifest.json")))!;
        manifest["version"] = version;
        var script = File.ReadAllText(Path.Combine(Fixture, "dist", "system.js"));
        var sample = SampleContentPack.Load(SampleContentPack.Mausritter);
        var pack = JsonNode.Parse(sample.Pack)!;
        foreach (var source in pack["manifest"]!["sources"]!.AsArray())
        {
            source!["kind"] = "srd";
        }

        var pluginPack = JsonNode.Parse(File.ReadAllText(Path.Combine(Fixture, "dist", "pack.json")))!;
        (string, byte[])[] compendium =
        [
            ("compendium/mausritter-sample/pack.json", Encoding.UTF8.GetBytes(pack.ToJsonString())),
            .. sample.Images.Select(image => ($"compendium/mausritter-sample/images/{image.Key}", image.Value)),
        ];
        if (facets is not null)
        {
            pluginPack["facets"] = JsonNode.Parse(facets);
            compendium = [];
        }

        return ContentPackArchive.Of(
        [
            ("manifest.json", Encoding.UTF8.GetBytes(manifest.ToJsonString())),
            ("system.js", Encoding.UTF8.GetBytes(change?.Invoke(script) ?? script)),
            ("pack.json", Encoding.UTF8.GetBytes(pluginPack.ToJsonString())),
            ("golden.json", File.ReadAllBytes(Path.Combine(Fixture, "golden.json"))),
            .. compendium,
        ]);
    }

    private async Task<string> InstalledScript(string version)
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        var plugin = await scope.ServiceProvider.GetRequiredService<IRulePluginRepository>()
            .FindByIdAsync(RulePluginId.From($"mausritter@{version}"), Token);

        return plugin!.Script;
    }

    private async Task WaitUntilRemovedAsync(string pluginId)
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        var plugins = scope.ServiceProvider.GetRequiredService<IRulePluginRepository>();
        for (var attempt = 0; attempt < 60; attempt++)
        {
            if (await plugins.FindRemovedAsync(RulePluginId.From(pluginId), Token) is not null)
            {
                return;
            }

            await Task.Delay(TimeSpan.FromMilliseconds(500), Token);
        }

        throw new TimeoutException($"{pluginId} was not removed.");
    }

    private async Task<Dictionary<string, long>> Counts()
    {
        _ = _factory.Services;
        var counts = new Dictionary<string, long>(StringComparer.Ordinal);
        foreach (var name in new[] { "rulePlugins", "removedRulePlugins", "contentPacks", "compendiumEntries", "bookSections", "images.files" })
        {
            counts[name] = await _factory.Database.GetCollection<BsonDocument>(name)
                .CountDocumentsAsync(_ => true, cancellationToken: Token);
        }

        return counts;
    }
}
