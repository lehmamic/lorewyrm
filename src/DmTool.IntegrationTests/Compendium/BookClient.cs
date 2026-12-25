using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Infrastructure.Persistence.Users;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.RulePlugins;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Compendium;

internal static class BookClient
{
    public const string SampleBook = "dnd-2024:sample-book";

    public static TheoryData<bool, string> GameMastersAndCharacters => new()
    {
        { false, "of a player" },
        { false, "without an owner" },
        { false, "own" },
        { true, "of a player" },
        { true, "without an owner" },
        { true, "own" },
    };

    public static async Task<HttpClient> CreateGameMasterAsync(this ApiFactory factory, bool isAdministrator, string book)
    {
        if (isAdministrator)
        {
            return factory.CreateAdministratorClient(Guid.NewGuid().ToString("N"));
        }

        var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString("N"));
        await factory.AssignBookAsync(gameMaster, book);

        return gameMaster;
    }

    public static async Task<string> StartCharacterAsync(
        HttpClient gameMaster, HttpClient player, string campaignId, string whose)
    {
        var (client, mutation, input, fields) = whose == "without an owner"
            ? (gameMaster, "startCampaignCharacter", "StartCampaignCharacterInput", (object)new { campaignId })
            : (whose == "own" ? gameMaster : player, "startCharacter", "StartCharacterInput", new { campaignId, workflowId = "create" });
        var result = await client.GraphQLAsync(
            $$"""mutation($input: {{input}}!) { {{mutation}}(input: $input) { character { id } } }""", new { input = fields });

        return result.GetProperty("data").GetProperty(mutation).GetProperty("character").GetProperty("id").GetString()!;
    }

    public static async Task ImportBookAsync(this ApiFactory factory, string system, string source, object entry)
    {
        var pack = new
        {
            manifest = new
            {
                id = $"{system}-book",
                system,
                version = "1.0.0",
                schemaVersion = 1,
                name = new { en = "Sample book", de = "Beispielbuch" },
                originalLanguage = "en",
                languages = new[] { "en", "de" },
                sources = new[] { new { id = source, kind = "book", name = new { en = "Sample Handbook", de = "Beispiel-Handbuch" }, license = "proprietary" } },
            },
            entries = new[] { entry },
        };
        using var administrator = factory.CreateAdministratorClient();
        using var content = new ByteArrayContent(
            ContentPackArchive.Of(new SampleContentPack(JsonSerializer.Serialize(pack), new Dictionary<string, byte[]>())));
        content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        using var response = await administrator.PostAsync("/admin/content-packs", content, TestContext.Current.CancellationToken);

        Assert.True(
            response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    public static async Task<string> CreateCampaignWithBooksAsync(
        this ApiFactory factory, HttpClient gameMaster, params string[] books)
    {
        var campaignId = await gameMaster.CreateCampaignAsync();
        foreach (var book in books)
        {
            await factory.AssignBookAsync(gameMaster, book);
            await gameMaster.SwitchCampaignBookAsync("unlockCampaignBook", campaignId, book);
        }

        return campaignId;
    }

    public static async Task AssignBookAsync(this ApiFactory factory, HttpClient user, string book) =>
        await factory.SwitchBookAsync("assignBook", user, book);

    public static async Task RevokeBookAsync(this ApiFactory factory, HttpClient user, string book) =>
        await factory.SwitchBookAsync("revokeBook", user, book);

    public static async Task<JsonElement> SwitchCampaignBookAsync(
        this HttpClient client, string mutation, string campaignId, string bookId)
    {
        var input = $"{char.ToUpperInvariant(mutation[0])}{mutation[1..]}Input";
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: {{input}}!) {
              {{mutation}}(input: $input) {
                campaign { books { bookId name isOpen unlockedByViewer viewerCanUnlock } }
                errors { ... on Error { message } }
              }
            }
            """,
            new { input = new { campaignId, bookId } });
        var payload = result.GetProperty("data").GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.ToString());

        return payload.GetProperty("campaign").GetProperty("books");
    }

    public static async Task<string> FindBookOwnerIdAsync(this HttpClient administrator, string subject)
    {
        var result = await administrator.GraphQLAsync(
            "query($search: String) { bookOwners(search: $search) { nodes { id } } }", new { search = subject });

        return Assert.Single(result.GetProperty("data").GetProperty("bookOwners").GetProperty("nodes").EnumerateArray())
            .GetProperty("id").GetString()!;
    }

    public static async Task JoinAsync(
        this ApiFactory factory, string campaignId, HttpClient user, CampaignRole role = CampaignRole.Player)
    {
        await user.GraphQLAsync("{ viewer { id } }");
        var token = TestContext.Current.CancellationToken;
        var campaigns = new MongoCampaignRepository(factory.Database);
        var member = await new MongoUserRepository(factory.Database).FindBySubjectAsync(SubjectOf(user), token);
        var campaign = await campaigns.FindByIdAsync(CampaignId.From(ToGuid(campaignId)), token);

        await campaigns.UpdateAsync(CampaignFactory.With(campaign!, campaign!.Members.With(member!.Id, role)), token);
    }

    public static Guid ToGuid(string globalId) =>
        Guid.ParseExact(Encoding.UTF8.GetString(Convert.FromBase64String(globalId)).Split(':')[1], "N");

    private static async Task SwitchBookAsync(this ApiFactory factory, string mutation, HttpClient user, string bookId)
    {
        await user.GraphQLAsync("{ viewer { id } }");
        using var administrator = factory.CreateAdministratorClient();
        var userId = await administrator.FindBookOwnerIdAsync(SubjectOf(user));
        var input = $"{char.ToUpperInvariant(mutation[0])}{mutation[1..]}Input";
        var result = await administrator.GraphQLAsync(
            $$"""
            mutation($input: {{input}}!) {
              {{mutation}}(input: $input) { bookOwner { bookIds } errors { ... on Error { message } } }
            }
            """,
            new { input = new { userId, bookId } });
        var payload = result.GetProperty("data").GetProperty(mutation);

        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.ToString());
    }

    private static string SubjectOf(HttpClient client) =>
        client.DefaultRequestHeaders.GetValues(TestAuthenticationHandler.SubjectHeader).Single();
}
