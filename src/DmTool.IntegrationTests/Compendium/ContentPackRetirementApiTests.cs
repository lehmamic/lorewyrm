using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.IntegrationTests.Api;
using DmTool.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Compendium;

public sealed class ContentPackRetirementApiTests(SamplePacksFixture fixture) : IClassFixture<SamplePacksFixture>
{
    private ApiFactory Api => fixture.Api;

    private const string Packs = "{ contentPacks { id packId ruleSystemName version sourceNames entryCount isFromPlugin retiredAt systemId languages importedAt sources { bookId name } } }";

    private const string Catalog =
        """
        {
          books(includeOpen: true) { id }
          compendiumEntries(systemId: "dnd-2024") { totalCount }
          compendiumEntriesByIds(ids: ["dnd-2024:monster:cave-toad"]) { name removed }
          readableBooks(systemId: "dnd-2024") { bookId }
        }
        """;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AnAdministratorRetiresAPackAndRestoresIt()
    {
        using var administrator = Api.CreateAdministratorClient();
        var pack = await ReadPackAsync(administrator, SampleContentPack.Dnd);
        var id = pack.GetProperty("id").GetString();
        Assert.Equal(SampleContentPack.Dnd, pack.GetProperty("packId").GetString());
        Assert.Equal("dnd-2024", pack.GetProperty("systemId").GetString());
        Assert.Contains("en", pack.GetProperty("languages").EnumerateArray().Select(language => language.GetString()));
        Assert.NotEqual(JsonValueKind.Null, pack.GetProperty("importedAt").ValueKind);
        Assert.Contains(
            "dnd-2024:sample-book",
            pack.GetProperty("sources").EnumerateArray().Select(source => source.GetProperty("bookId").GetString()));
        var before = await ReadAsync(administrator, Catalog);

        var preview = await ReadAsync(
            administrator, "query($id: ID!) { contentPackRetirement(id: $id) { entryCount chapterCount } }", new { id });
        var retired = await ChangeAsync(administrator, "retireContentPack", id);

        Assert.Equal(
            (5, 3),
            (preview.GetProperty("contentPackRetirement").GetProperty("entryCount").GetInt32(),
                preview.GetProperty("contentPackRetirement").GetProperty("chapterCount").GetInt32()));
        Assert.NotEqual(JsonValueKind.Null, retired.GetProperty("contentPack").GetProperty("retiredAt").ValueKind);
        var after = await ReadAsync(administrator, Catalog);
        Assert.Equal(0, after.GetProperty("compendiumEntries").GetProperty("totalCount").GetInt32());
        Assert.True(after.GetProperty("compendiumEntriesByIds")[0].GetProperty("removed").GetBoolean());
        Assert.Equal(0, after.GetProperty("readableBooks").GetArrayLength());
        Assert.DoesNotContain("sample-book", after.GetProperty("books").ToString(), StringComparison.Ordinal);
        Assert.Equal(5, await CountAsync("compendiumEntries", "layers.packId"));
        Assert.Equal(5, await CountAsync("bookSections", "layers.packId"));

        using var content = new ByteArrayContent(ContentPackArchive.Of(SampleContentPack.Load(SampleContentPack.Dnd)));
        content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        using var upload = await administrator.PostAsync("/admin/content-packs", content, Token);
        var answer = JsonDocument.Parse(await upload.Content.ReadAsStringAsync(Token)).RootElement;
        Assert.Equal(HttpStatusCode.OK, upload.StatusCode);
        Assert.Equal("unchanged", answer.GetProperty("status").GetString());
        Assert.Contains("is retired", answer.GetProperty("warnings")[0].GetString(), StringComparison.Ordinal);

        var start = Api.Services.GetServices<IHostedService>()
            .Single(service => service.GetType().Name == "CompendiumPackStartup");
        await start.StartAsync(Token);
        Assert.Equal(0, (await ReadAsync(administrator, Catalog)).GetProperty("compendiumEntries").GetProperty("totalCount").GetInt32());

        var restored = await ChangeAsync(administrator, "restoreContentPack", id);

        Assert.Equal(JsonValueKind.Null, restored.GetProperty("contentPack").GetProperty("retiredAt").ValueKind);
        Assert.Equal(before.ToString(), (await ReadAsync(administrator, Catalog)).ToString());
    }

    [Fact]
    public async Task AReplacedIdAnswersWithTheNewEntry()
    {
        const string former = "dnd-2024:monster:marsh-toad";
        using var administrator = Api.CreateAdministratorClient();
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var pack = JsonNode.Parse(sample.Pack)!;
        pack["manifest"]!["version"] = "9.0.0";
        pack["entries"]!.AsArray()
            .Single(entry => entry!["id"]!.GetValue<string>() == "dnd-2024:monster:cave-toad")!["replaces"] = new JsonArray(former);
        using var content = new ByteArrayContent(ContentPackArchive.Of(sample with { Pack = pack.ToJsonString() }));
        content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        using var upload = await administrator.PostAsync("/admin/content-packs", content, Token);
        Assert.True(upload.IsSuccessStatusCode, await upload.Content.ReadAsStringAsync(Token));

        var found = (await ReadAsync(
                administrator,
                "query($ids: [String!]!) { compendiumEntriesByIds(ids: $ids) { id replacedIds } }",
                new { ids = new[] { former } }))
            .GetProperty("compendiumEntriesByIds")[0];

        Assert.Equal("dnd-2024:monster:cave-toad", found.GetProperty("id").GetString());
        Assert.Equal(former, Assert.Single(found.GetProperty("replacedIds").EnumerateArray()).GetString());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("package-publisher")]
    public async Task RefusesEveryoneButAdministrators(string? role)
    {
        using var administrator = Api.CreateAdministratorClient();
        var id = (await ReadPackAsync(administrator, SampleContentPack.Mausritter)).GetProperty("id").GetString();
        using var client = Api.CreateClientFor(Guid.NewGuid().ToString());
        if (role is not null)
        {
            client.DefaultRequestHeaders.Add(TestAuthenticationHandler.RealmRoleHeader, role);
        }

        foreach (var query in new[]
                 {
                     "{ contentPacks { id } }",
                     "query($id: ID!) { contentPackRetirement(id: $id) { entryCount } }",
                     "mutation($id: ID!) { retireContentPack(input: { id: $id }) { errors { __typename } } }",
                     "mutation($id: ID!) { restoreContentPack(input: { id: $id }) { errors { __typename } } }",
                 })
        {
            var refused = await client.GraphQLAsync(query, new { id }, allowErrors: true);
            Assert.Equal("FORBIDDEN", refused.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
        }
    }

    [Fact]
    public async Task AStaleIdAndAPackOfAPluginAreErrorsOfThePayload()
    {
        using var administrator = Api.CreateAdministratorClient();
        var id = (await ReadPackAsync(administrator, SampleContentPack.Mausritter)).GetProperty("id").GetString();
        var gone = Convert.ToBase64String("ContentPack:dnd-2024-gone"u8);
        var packs = Api.Database.GetCollection<ContentPackDocument>(ContentPackDocument.CollectionName);
        await Api.ChangeRulesContentAsync(() => packs.UpdateOneAsync(
            pack => pack.Id == SampleContentPack.Mausritter,
            Builders<ContentPackDocument>.Update.Set(pack => pack.Origin, Domain.Compendium.PackOrigin.Plugin),
            cancellationToken: Token));

        foreach (var (packId, message) in new[] { (gone, "is not installed"), (id!, "came with a plugin") })
        {
            var result = await ChangeAsync(administrator, "retireContentPack", packId);
            Assert.Contains(message, result.GetProperty("errors")[0].GetProperty("message").GetString(), StringComparison.Ordinal);
            var preview = await ReadAsync(
                administrator, "query($id: ID!) { contentPackRetirement(id: $id) { entryCount } }", new { id = packId });
            Assert.Equal(JsonValueKind.Null, preview.GetProperty("contentPackRetirement").ValueKind);
        }

        Assert.True((await ReadPackAsync(administrator, SampleContentPack.Mausritter)).GetProperty("isFromPlugin").GetBoolean());
    }

    private static async Task<JsonElement> ReadAsync(HttpClient client, string query, object? variables = null) =>
        (await client.GraphQLAsync(query, variables)).GetProperty("data");

    private static async Task<JsonElement> ReadPackAsync(HttpClient client, string packId) =>
        (await ReadAsync(client, Packs)).GetProperty("contentPacks").EnumerateArray()
            .Single(candidate => candidate.GetProperty("packId").GetString() == packId);

    private static async Task<JsonElement> ChangeAsync(HttpClient client, string mutation, string? id) =>
        (await ReadAsync(
            client,
            $"mutation($id: ID!) {{ {mutation}(input: {{ id: $id }}) {{ contentPack {{ retiredAt }} errors {{ ... on Error {{ message }} }} }} }}",
            new { id }))
        .GetProperty(mutation);

    private async Task<long> CountAsync(string collection, string field) =>
        await Api.Database.GetCollection<BsonDocument>(collection)
            .CountDocumentsAsync(new BsonDocument(field, SampleContentPack.Dnd), cancellationToken: Token);
}
