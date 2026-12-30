using System.Text.Json;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.Api;

public sealed class ArticleLanguageApiTests(SharedApi factory)
{
    private const string Fields = "id name language languages texts { language name content }";

    [Fact]
    public async Task ReadsAndWritesAnArticleInTwoLanguagesAlsoForClientsThatKnowNone()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var worldId = await CreateWorldAsync(client);
        var id = (await MutateAsync(
            client, "createArticle", "CreateArticleInput",
            new
            {
                worldId,
                name = "Zollhaus",
                category = "BUILDING",
                language = "de",
                otherTexts = new[] { new { language = "en", name = "Toll House" } },
            })).GetProperty("id").GetString()!;

        var english = await ReadAsync(client, id);
        Assert.Equal(("Toll House", "en"), (Name(english), english.GetProperty("language").GetString()));
        Assert.Equal(["de", "en"], english.GetProperty("texts").EnumerateArray().Select(text => text.GetProperty("language").GetString()));

        await client.GraphQLAsync("mutation { updateMyPreferences(input: { locale: \"de\" }) { preferences { locale } } }");
        Assert.Equal("Zollhaus", Name(await ReadAsync(client, id)));

        // A client from before the languages sends back what it showed.
        await MutateAsync(
            client, "updateArticle", "UpdateArticleInput",
            new { id, name = "Mauthaus", category = "BUILDING", references = Array.Empty<object>() });
        var saved = await ReadAsync(client, id);
        Assert.Equal(
            [("de", "Mauthaus"), ("en", "Toll House")],
            saved.GetProperty("texts").EnumerateArray()
                .Select(text => (text.GetProperty("language").GetString()!, Name(text)!)));

        var listed = await client.GraphQLAsync(
            "query($id: ID!) { node(id: $id) { ... on World { articles { name searchTexts } } } }", new { id = worldId });
        var summary = Assert.Single(listed.GetProperty("data").GetProperty("node").GetProperty("articles").EnumerateArray());
        Assert.Equal(["Toll House"], summary.GetProperty("searchTexts").EnumerateArray().Select(text => text.GetString()));
    }

    [Fact]
    public async Task ASaveOfAClientThatKnowsNoLanguagesKeepsTheOnlyTextInItsLanguage()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var worldId = await CreateWorldAsync(client);
        var id = (await MutateAsync(
            client, "createArticle", "CreateArticleInput",
            new { worldId, name = "Zollhaus", category = "BUILDING", language = "de" })).GetProperty("id").GetString()!;

        await MutateAsync(
            client, "updateArticle", "UpdateArticleInput",
            new { id, name = "Mauthaus", category = "BUILDING", references = Array.Empty<object>() });

        var saved = await ReadAsync(client, id);
        Assert.Equal(("Mauthaus", "de"), (Name(saved), saved.GetProperty("language").GetString()));
        Assert.Equal(["de"], saved.GetProperty("languages").EnumerateArray().Select(language => language.GetString()));
    }

    [Fact]
    public async Task McpReadsWritesAndAssignsALanguage()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var worldId = (await client.CallToolAsync("create_world", new { kind = "Own", name = "Aerthos" })).GetProperty("id").GetGuid();
        var created = await client.CallToolAsync(
            "create_article", new { name = "Toll House", category = "Building", worldId, language = "de" });
        var articleId = created.GetProperty("id").GetGuid();

        var assigned = await client.CallToolAsync("assign_article_language", new { articleId, from = "de", to = "en" });
        await client.CallToolAsync(
            "update_article", new { articleId, name = "Zollhaus", category = "Building", language = "de" });
        var german = await client.CallToolAsync("get_article", new { articleId, language = "de" });
        var mine = await client.CallToolAsync("get_article", new { articleId });
        await client.CallToolAsync("create_article", new { name = "Weir", category = "Building", worldId, language = "en" });
        var listed = await client.CallToolAsync("list_articles", new { worldId });
        var (isError, message) = await client.TryCallToolAsync("assign_article_language", new { articleId, from = "de", to = "en" });

        Assert.Equal("en", assigned.GetProperty("language").GetString());
        Assert.Equal("Zollhaus", Name(german));
        Assert.Equal("Toll House", Name(mine));
        Assert.Equal(
            [("Toll House", "de,en"), ("Weir", "en")],
            listed.EnumerateArray().Select(article => (
                Name(article)!,
                string.Join(",", article.GetProperty("languages").EnumerateArray().Select(language => language.GetString())))));
        Assert.True(isError);
        Assert.Contains("already", message, StringComparison.Ordinal);
    }

    private static string? Name(JsonElement element) => element.GetProperty("name").GetString();

    private static async Task<JsonElement> ReadAsync(HttpClient client, string id) =>
        (await client.GraphQLAsync($"query($id: ID!) {{ node(id: $id) {{ ... on Article {{ {Fields} }} }} }}", new { id }))
        .GetProperty("data").GetProperty("node");

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, string inputType, object input)
    {
        var result = await client.GraphQLAsync(
            $"mutation($input: {inputType}!) {{ {mutation}(input: $input) {{ article {{ id }} errors {{ ... on Error {{ message }} }} }} }}",
            new { input });
        var payload = result.GetProperty("data").GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.ToString());

        return payload.GetProperty("article");
    }

    private static async Task<string> CreateWorldAsync(HttpClient client)
    {
        var result = await client.GraphQLAsync(
            """
            mutation { createWorld(input: { world: { kind: OWN, name: "Aerthos", appearance: { color: TEAL } } }) {
              world { id } errors { ... on Error { message } } } }
            """);

        return result.GetProperty("data").GetProperty("createWorld").GetProperty("world").GetProperty("id").GetString()!;
    }
}
