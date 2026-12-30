using DmTool.IntegrationTests.Persistence;
using DmTool.IntegrationTests.RulePlugins;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Api;

public sealed class ListTrafficTests : IAsyncLifetime
{
    private const int LargeText = 100_000;

    private readonly CollectionTraffic _articles = new("articles");
    private readonly CollectionTraffic _characters = new("characters");
    private readonly ApiFactory _factory;
    private HttpClient _gameMaster = null!;

    public ListTrafficTests() => _factory = new ApiFactory { Traffic = [_articles, _characters] };

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await _factory.InitializeAsync();
        _gameMaster = _factory.CreateClientFor(Guid.NewGuid().ToString());
    }

    public async ValueTask DisposeAsync()
    {
        _gameMaster.Dispose();
        await _factory.DisposeAsync();
    }

    [Theory]
    [InlineData("linkTargets { name }", "Vex", "Mira")]
    [InlineData("articles { name }", "Vex")]
    [InlineData("npcs { name }", "Vex")]
    [InlineData("sceneTransitions { condition }")]
    public async Task AListReadsNoContents(string list, params string[] names)
    {
        var id = await _gameMaster.CreateCampaignAsync();
        await _gameMaster.GraphQLAsync(
            "mutation($input: CreateArticleInput!) { createArticle(input: $input) { article { id } } }",
            new { input = new { campaignId = id, name = "Vex", category = "PERSON" } });
        await _gameMaster.CreateFinishedCharacterAsync(id);
        var text = new string('x', LargeText);
        await EnlargeAsync("articles", new BsonDocument { ["content"] = text, ["texts.$[].content"] = text });
        await EnlargeAsync("characters", new BsonDocument("play", $$"""{"notes":"{{text}}"}"""));

        var answer = string.Empty;
        long ofCharacters = 0;
        var ofArticles = await _articles.MeasureAsync(async () => ofCharacters = await _characters.MeasureAsync(async () =>
            answer = (await _gameMaster.GraphQLAsync($$"""query($id: ID!) { campaign(id: $id) { {{list}} } }""", new { id })).ToString()));

        Assert.All(names, name => Assert.Contains(name, answer, StringComparison.Ordinal));
        Assert.True(
            ofArticles + ofCharacters is > 0 and < LargeText,
            $"{list} read {ofArticles:N0} bytes of articles and {ofCharacters:N0} of characters. Read them with ListOutlines….");
    }

    private Task EnlargeAsync(string collection, BsonDocument values) =>
        _factory.Database.GetCollection<BsonDocument>(collection)
            .UpdateManyAsync(new BsonDocument(), new BsonDocument("$set", values), cancellationToken: Token);
}
