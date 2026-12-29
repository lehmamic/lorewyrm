using System.Diagnostics;
using System.Text.Json;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Api;

public sealed class SeedImportTests(SeedImportTests.ImportServer factory) : IClassFixture<SeedImportTests.ImportServer>
{
    private const string ArticleFields = "articles { articleId parentId name category order status summary sourceKey }";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ImportsTheSeedOnceAndThenChangesNothing()
    {
        factory.StartServer();
        var address = factory.ClientOptions.BaseAddress.ToString();
        var subject = Guid.NewGuid().ToString();
        using var client = factory.CreateClientFor(subject);

        var first = await ImportSeedAsync(address, subject);
        var imported = await ReadAsync(client);
        var published = Id(Article(imported.GetProperty("myWorlds")[0], "world/order/index"));
        await client.GraphQLAsync(
            "mutation($input: SetArticleStatusInput!) { setArticleStatus(input: $input) { article { status } } }",
            new { input = new { id = published, status = "PUBLISHED" } });
        imported = await ReadAsync(client);
        var second = await ImportSeedAsync(address, subject);
        var unchanged = await ReadAsync(client);

        Assert.Contains("World articles: 9 created, 0 updated, 0 unchanged", first);
        Assert.Contains("Campaigns: 1 created, 0 updated, 0 unchanged", first);
        Assert.Contains("Campaign articles: 13 created, 0 updated, 0 unchanged", first);
        Assert.Contains("Stat blocks: 1 created, 0 updated, 0 unchanged", first);
        Assert.Contains("the rule system Mausritter is not active yet", first);
        AssertImported(imported);

        Assert.Contains("World articles: 0 created, 0 updated, 8 unchanged", second);
        Assert.Contains("Campaigns: 0 created, 0 updated, 1 unchanged", second);
        Assert.Contains("Campaign articles: 0 created, 0 updated, 13 unchanged", second);
        Assert.Contains("Stat blocks: 0 created, 0 updated, 1 unchanged", second);
        Assert.Equal(imported.ToString(), unchanged.ToString());
        Assert.Equal(
            "PUBLISHED", Article(unchanged.GetProperty("myWorlds")[0], "world/order/index").GetProperty("status").GetString());

        var port = Article(imported.GetProperty("myWorlds")[0], "world/coast/port-ember");
        var order = Article(imported.GetProperty("myWorlds")[0], "world/order/index");
        await AssertContentAsync(client, imported, port, order);
        await AssertNpcAsync(client, imported, port, order);
        await AssertLanguagesAsync(client, imported, "en");
    }

    [Fact]
    public async Task AddsASecondLanguageNextToTheFirstAndThenChangesNothing()
    {
        factory.StartServer();
        var address = factory.ClientOptions.BaseAddress.ToString();
        var subject = Guid.NewGuid().ToString();
        using var client = factory.CreateClientFor(subject);

        await ImportSeedAsync(address, subject);
        var imported = await ReadAsync(client);
        var english = await ReadTextsAsync(client, imported);
        await client.GraphQLAsync(
            "mutation($input: UpdateMyPreferencesInput!) { updateMyPreferences(input: $input) { preferences { locale } } }",
            new { input = new { locale = "de-CH" } });

        // Without the option the language of the user counts.
        var second = await ImportSeedAsync(address, subject, language: null);
        var both = await ReadTextsAsync(client, imported);
        var german = await ImportSeedAsync(address, subject, language: null);
        var again = await ImportSeedAsync(address, subject);

        Assert.Contains("in German (de)", second);
        Assert.Contains("World articles: 0 created, 8 updated, 0 unchanged", second);
        Assert.Contains("Campaign articles: 0 created, 13 updated, 0 unchanged", second);
        foreach (var output in (string[])[german, again])
        {
            Assert.Contains("World articles: 0 created, 0 updated, 8 unchanged", output);
            Assert.Contains("Campaign articles: 0 created, 0 updated, 13 unchanged", output);
        }

        await AssertLanguagesAsync(client, imported, "de", "en");
        Assert.Equal(english, both.Where(text => text.Language == "en"));
        Assert.Equal(english.Count, both.Count(text => text.Language == "de"));
        Assert.Equal(both, await ReadTextsAsync(client, imported));
    }

    [Fact]
    public async Task RefusesALanguageItDoesNotKnowBeforeAnythingIsWritten()
    {
        factory.StartServer();
        var subject = Guid.NewGuid().ToString();
        using var client = factory.CreateClientFor(subject);

        var error = await Assert.ThrowsAsync<Xunit.Sdk.TrueException>(
            () => ImportSeedAsync(factory.ClientOptions.BaseAddress.ToString(), subject, "fr"));

        Assert.Contains("The language \"fr\" is not supported. Use --language de or en.", error.Message);
        Assert.Empty((await ReadAsync(client)).GetProperty("myWorlds").EnumerateArray());
    }

    private static async Task AssertLanguagesAsync(HttpClient client, JsonElement data, params string[] languages)
    {
        var read = await client.GraphQLAsync(
            "query($ids: [ID!]!) { nodes(ids: $ids) { ... on Article { languages } } }", new { ids = ArticleIds(data) });

        Assert.All(
            read.GetProperty("data").GetProperty("nodes").EnumerateArray(),
            article => Assert.Equal(
                languages, article.GetProperty("languages").EnumerateArray().Select(code => code.GetString()!).Order()));
    }

    private static async Task<IReadOnlyList<(string Id, string Language, string Text)>> ReadTextsAsync(
        HttpClient client, JsonElement data)
    {
        var read = await client.GraphQLAsync(
            """
            query($ids: [ID!]!) { nodes(ids: $ids) { ... on Article { id texts {
              language name aliases summary role content
              npc { appearance background motivation relationships rumours secret }
            } } } }
            """,
            new { ids = ArticleIds(data) });

        return
        [
            .. read.GetProperty("data").GetProperty("nodes").EnumerateArray()
                .SelectMany(article => article.GetProperty("texts").EnumerateArray()
                    .Select(text => (
                        article.GetProperty("id").GetString()!,
                        text.GetProperty("language").GetString()!,
                        text.ToString())))
                .OrderBy(text => text.Item1, StringComparer.Ordinal)
                .ThenBy(text => text.Item2, StringComparer.Ordinal),
        ];
    }

    private static string[] ArticleIds(JsonElement data) =>
    [
        .. new[] { data.GetProperty("myWorlds")[0], data.GetProperty("myCampaigns")[0] }
            .SelectMany(scope => scope.GetProperty("articles").EnumerateArray())
            .Select(Id),
    ];

    private static void AssertImported(JsonElement data)
    {
        var world = Assert.Single(data.GetProperty("myWorlds").EnumerateArray());
        var campaign = Assert.Single(data.GetProperty("myCampaigns").EnumerateArray());
        Assert.Equal("Thalmere", world.GetProperty("name").GetString());
        Assert.Equal("The Dimming Lamps", campaign.GetProperty("name").GetString());
        Assert.Equal("MONTHLY", campaign.GetProperty("rhythm").GetProperty("kind").GetString());

        var port = Article(world, "world/coast/port-ember");
        Assert.Equal("SETTLEMENT", port.GetProperty("category").GetString());
        Assert.Equal("DRAFT", port.GetProperty("status").GetString());
        Assert.Equal(Id(Article(world, "world/coast/index")), port.GetProperty("parentId").GetString());

        var fog = Article(campaign, "doc:scene-fog");
        var door = Article(campaign, "doc:scene-door");
        Assert.Equal("SCENE", fog.GetProperty("category").GetString());
        Assert.Equal(5, campaign.GetProperty("sceneTransitions").GetArrayLength());
        Assert.Contains(
            campaign.GetProperty("sceneTransitions").EnumerateArray(),
            link => link.GetProperty("sourceId").GetString() == Id(fog)
                    && link.GetProperty("targetId").GetString() == Id(door)
                    && link.GetProperty("condition").GetString() == "if they follow the wax");
        var guard = Assert.Single(campaign.GetProperty("statblocks").EnumerateArray());
        Assert.Equal(("Wax Guard", "statblock:wax-guard"), (
            guard.GetProperty("name").GetString(), guard.GetProperty("sourceKey").GetString()));
        Assert.Equal("CR 1/2 · 100 XP", guard.GetProperty("view").GetProperty("summary").GetString());

        var cellar = Article(campaign, "doc:arc-01-fog/phase-01/place-cellar");
        var quest = Article(campaign, "doc:arc-01-fog/phase-01/quest-wicks");
        Assert.Equal("The missing wicks", quest.GetProperty("name").GetString());
        Assert.Equal(Id(Article(campaign, "doc:arc-01-fog/01-plot")), quest.GetProperty("parentId").GetString());
        Assert.Equal([0, 1], new[] { cellar, quest }.Select(article => article.GetProperty("order").GetInt32()));
    }

    private static async Task AssertContentAsync(HttpClient client, JsonElement data, JsonElement port, JsonElement order)
    {
        var overview = Article(data.GetProperty("myCampaigns")[0], "doc:kampagne");
        var read = await client.GraphQLAsync(
            "query($ids: [ID!]!) { nodes(ids: $ids) { ... on Article { content references { field target { articleId } } } } }",
            new { ids = new[] { Id(overview), Id(order) } });
        var nodes = read.GetProperty("data").GetProperty("nodes");
        var worldId = data.GetProperty("myWorlds")[0].GetProperty("id").GetString()!;

        Assert.Contains(
            $"[Port Ember](/worlds/{Uri.EscapeDataString(worldId)}/wiki/{Uri.EscapeDataString(Id(port))})",
            nodes[0].GetProperty("content").GetString());
        var seat = Assert.Single(nodes[1].GetProperty("references").EnumerateArray());
        Assert.Equal("seat", seat.GetProperty("field").GetString());
        Assert.Equal(Id(port), seat.GetProperty("target").GetProperty("articleId").GetString());
    }

    private static async Task AssertNpcAsync(HttpClient client, JsonElement data, JsonElement port, JsonElement order)
    {
        var tallow = Article(data.GetProperty("myCampaigns")[0], "npc:tallow");
        var read = await client.GraphQLAsync(
            """
            query($id: ID!) { node(id: $id) { ... on Article {
              isReleased role references { field target { articleId } }
              npc { relationships secret statblock { statblock { name } } loot { entryId text } }
            } } }
            """,
            new { id = Id(tallow) });
        var article = read.GetProperty("data").GetProperty("node");
        var npc = article.GetProperty("npc");

        Assert.Equal(("PERSON", "Wax trader"), (
            tallow.GetProperty("category").GetString(), tallow.GetProperty("summary").GetString()));
        Assert.False(article.GetProperty("isReleased").GetBoolean());
        Assert.Equal("Wax trader", article.GetProperty("role").GetString());
        Assert.Equal(
            [("affiliation", Id(order)), ("faction", Id(order)), ("location", Id(port)), ("residence", Id(port))],
            article.GetProperty("references").EnumerateArray()
                .Select(reference => (
                    reference.GetProperty("field").GetString()!,
                    reference.GetProperty("target").GetProperty("articleId").GetString()!))
                .Order());
        Assert.Contains("[cellar](/campaigns/", npc.GetProperty("relationships").GetString());
        Assert.StartsWith("Melts the stolen wicks.", npc.GetProperty("secret").GetString());
        Assert.Equal("Wax Guard", npc.GetProperty("statblock").GetProperty("statblock").GetProperty("name").GetString());
        Assert.Equal(
            ["2W6 copper coins", "a bent wick trimmer"],
            npc.GetProperty("loot").EnumerateArray().Select(item => item.GetProperty("text").GetString()));
    }

    private static JsonElement Article(JsonElement scope, string sourceKey) =>
        scope.GetProperty("articles").EnumerateArray()
            .Single(article => article.GetProperty("sourceKey").GetString() == sourceKey);

    private static string Id(JsonElement article) => article.GetProperty("articleId").GetString()!;

    private static async Task<JsonElement> ReadAsync(HttpClient client)
    {
        var result = await client.GraphQLAsync(
            $$"""
            query {
              myWorlds { id name updatedAt {{ArticleFields}} }
              myCampaigns { id name updatedAt rhythm { kind } {{ArticleFields}} sceneTransitions { sourceId targetId condition } statblocks { name sourceKey data updatedAt view { summary } } }
            }
            """);
        return result.GetProperty("data");
    }

    private static async Task<string> ImportSeedAsync(string address, string subject, string? language = "en")
    {
        var start = new ProcessStartInfo("node")
        {
            WorkingDirectory = Repository.Root,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            Environment = { ["DMTOOL_API_URL"] = address, ["DMTOOL_ACCESS_TOKEN"] = subject },
        };

        foreach (var argument in (string[])
                 [
                     "tooling/import/import-content.ts",
                     "--wiki", "seed/wiki",
                     "--prototype", "seed/prototype",
                     "--campaign", "camp:wiederkehr",
                     "--campaign", "camp:kornkammer",
                     .. language is null ? [] : (string[])["--language", language],
                 ])
        {
            start.ArgumentList.Add(argument);
        }

        using var process = Process.Start(start)!;
        var output = process.StandardOutput.ReadToEndAsync(Token);
        var error = process.StandardError.ReadToEndAsync(Token);
        await process.WaitForExitAsync(Token);

        Assert.True(process.ExitCode == 0, await error);
        return await output;
    }

    public sealed class ImportServer : ApiFactory
    {
        public ImportServer() => UseKestrel(0);
    }
}
