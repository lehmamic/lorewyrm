using System.Net;
using System.Net.Http.Headers;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Persistence;
using DmTool.IntegrationTests.RulePlugins;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Compendium;

public sealed class SheetTrafficTests : IAsyncLifetime
{
    private const string Entries = "compendiumEntries";
    private const string Packs = "contentPacks";

    private readonly CollectionTraffic _entries = new(Entries);
    private readonly CollectionTraffic _packs = new(Packs);
    private readonly CollectionTraffic _images = new("images.chunks");
    private readonly ApiFactory _factory;
    private HttpClient _player = null!;

    public SheetTrafficTests() => _factory = new ApiFactory { Traffic = [_entries, _packs, _images] };

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await _factory.InitializeAsync();
        _player = _factory.CreateClientFor(Guid.NewGuid().ToString());
    }

    public async ValueTask DisposeAsync()
    {
        _player.Dispose();
        await _factory.DisposeAsync();
    }

    [Fact]
    public async Task ASheetLoadsAnEntryAndAPackOnlyOnce()
    {
        var campaign = await _player.CreateCampaignAsync();
        var character = await _player.StartCharacterAsync(campaign);
        await _player.FinishCharacterAsync(character);
        // The first entries by id are the backgrounds, classes, feats and features that a sheet asks for
        var ids = (await Collection(Entries).Distinct<string>("_id", FilterDefinition<BsonDocument>.Empty, cancellationToken: Token).ToListAsync(Token))
            .Order(StringComparer.Ordinal).Take(80).ToArray();
        var entries = await SizeAsync(Entries, Builders<BsonDocument>.Filter.In("_id", ids));
        var packs = await SizeAsync(Packs, FilterDefinition<BsonDocument>.Empty);

        await OpenSheetAsync(character, campaign, ids);
        long ofPacks = 0;
        var again = await _entries.MeasureAsync(async () =>
            ofPacks = await _packs.MeasureAsync(() => OpenSheetAsync(character, campaign, ids)));

        TestContext.Current.TestOutputHelper?.WriteLine(
            $"stored: {entries:N0} bytes of entries, {packs:N0} of packs. Opened again: {again:N0} and {ofPacks:N0}");
        Assert.True(
            again > 0 && again < entries,
            $"A sheet that was open before read {again:N0} bytes of entries that take {entries:N0}. Read them with FindByIdsAsync, which keeps them.");
        Assert.True(
            ofPacks > 0 && ofPacks < 3 * packs,
            $"A sheet that was open before read {ofPacks:N0} bytes of packs that take {packs:N0}. Read them with ListAsync, which keeps them.");
    }

    [Fact]
    public async Task AnImageThatTheBrowserHasStaysInTheDatabase()
    {
        var uploaded = await _player.GraphQLAsync(
            "mutation($data: Base64String!) { uploadImage(input: { contentType: \"image/png\", data: $data }) { imageId } }",
            new { data = Convert.ToBase64String([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, .. new byte[50_000]]) });
        var id = uploaded.GetProperty("data").GetProperty("uploadImage").GetProperty("imageId").GetString();
        EntityTagHeaderValue tag = null!;

        var first = await _images.MeasureAsync(async () =>
        {
            using var response = await _player.GetAsync($"/images/{id}", Token);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            tag = response.Headers.ETag!;
        });
        var again = await _images.MeasureAsync(async () =>
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, $"/images/{id}");
            request.Headers.IfNoneMatch.Add(tag);
            using var response = await _player.SendAsync(request, Token);
            Assert.Equal((HttpStatusCode.NotModified, tag), (response.StatusCode, response.Headers.ETag));
            Assert.True(response.Headers.CacheControl!.Private);
        });

        Assert.True(first > 50_000);
        Assert.Equal(0, again);
    }

    // The requests of the sheet that read the compendium, as the browser sends them
    private async Task OpenSheetAsync(string character, string campaign, string[] ids)
    {
        await _player.GraphQLAsync(
            "query($id: ID!) { character(id: $id) { rulePlugin { systemId } calculation { stats } } }", new { id = character });
        for (var request = 0; request < 6; request++)
        {
            var result = await _player.GraphQLAsync(
                """
                query($ids: [String!]!, $campaignId: ID) {
                  compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, includeOwnBooks: true, locale: "en") { id name data }
                }
                """,
                new { ids, campaignId = campaign });
            Assert.Equal(ids.Length, result.GetProperty("data").GetProperty("compendiumEntriesByIds").GetArrayLength());
        }
    }

    private IMongoCollection<BsonDocument> Collection(string name) => _factory.Database.GetCollection<BsonDocument>(name);

    private async Task<long> SizeAsync(string collection, FilterDefinition<BsonDocument> filter) =>
        (await Collection(collection).Find(filter).ToListAsync(Token)).Sum(document => (long)document.ToBson().Length);
}
