using System.Text.Json;
using DmTool.Domain.Authorization;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class CharacterSecretApiTests(SharedApi factory) : IAsyncLifetime
{
    private const string Fields = "id title text isReleased viewerIsAuthor viewerCanRelease";

    private readonly HttpClient _gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
    private readonly HttpClient _owner = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
    private readonly HttpClient _fellow = factory.CreateClientFor(Guid.NewGuid().ToString(), "Ida");
    private readonly HttpClient _playingAdministrator = factory.CreateAdministratorClient();
    private readonly HttpClient _administrator = factory.CreateAdministratorClient();

    private string _campaign = "";
    private string _character = "";

    public async ValueTask InitializeAsync()
    {
        _campaign = await _gameMaster.CreateCampaignAsync();
        await factory.JoinAsync(_campaign, _owner);
        await factory.JoinAsync(_campaign, _fellow);
        await factory.JoinAsync(_campaign, _playingAdministrator, CampaignRole.Player);
        _character = await _owner.StartCharacterAsync(_campaign);
        await _owner.FinishCharacterAsync(_character);
    }

    public ValueTask DisposeAsync()
    {
        foreach (var client in new[] { _gameMaster, _owner, _fellow, _playingAdministrator, _administrator })
        {
            client.Dispose();
        }

        return ValueTask.CompletedTask;
    }

    [Fact]
    public async Task OnlyTheAuthorReadsASecretUntilItIsReleasedForTheGameMaster()
    {
        var before = await ReadUpdatedAtAsync();
        var secret = await CreateAsync();
        Assert.Equal(
            ("The heir", "I am the lost heir.", false, true, true),
            (secret.GetProperty("title").GetString(), secret.GetProperty("text").GetString(),
                secret.GetProperty("isReleased").GetBoolean(), secret.GetProperty("viewerIsAuthor").GetBoolean(),
                secret.GetProperty("viewerCanRelease").GetBoolean()));
        var id = secret.GetProperty("id").GetString()!;
        await MutateAsync("changeCharacterSecret", new { id, title = "The heir", text = "I am the hidden heir." });

        Assert.Equal(before, await ReadUpdatedAtAsync());
        Assert.Single(await ReadAsync(_owner));
        foreach (var client in new[] { _gameMaster, _fellow, _playingAdministrator })
        {
            Assert.Empty(await ReadAsync(client));
        }

        Assert.Equal(JsonValueKind.Null, (await QueryAsync(_administrator)).ValueKind);

        var released = await MutateAsync("setCharacterSecretRelease", new { id, isReleased = true });
        Assert.True(released.GetProperty("isReleased").GetBoolean());
        var seen = Assert.Single(await ReadAsync(_gameMaster));
        Assert.Equal(
            ("I am the hidden heir.", true, false),
            (seen.GetProperty("text").GetString(), seen.GetProperty("isReleased").GetBoolean(),
                seen.GetProperty("viewerIsAuthor").GetBoolean()));
        Assert.Empty(await ReadAsync(_fellow));
        Assert.Empty(await ReadAsync(_playingAdministrator));

        await MutateAsync("setCharacterSecretRelease", new { id, isReleased = false });
        Assert.Empty(await ReadAsync(_gameMaster));
        Assert.Equal(before, await ReadUpdatedAtAsync());
    }

    [Fact]
    public async Task TheAuthorDeletesAndRestoresASecret()
    {
        var id = (await CreateAsync()).GetProperty("id").GetString()!;

        var deleted = await SendAsync(_owner, "deleteCharacterSecret", new { id }, "id");
        Assert.Equal(id, deleted.GetProperty("data").GetProperty("deleteCharacterSecret").GetProperty("id").GetString());
        Assert.Empty(await ReadAsync(_owner));

        await MutateAsync("restoreCharacterSecret", new { id });
        Assert.Single(await ReadAsync(_owner));
    }

    [Fact]
    public async Task EveryChangeOfSomebodyElseIsRefusedAsIfTheSecretDidNotExist()
    {
        var id = (await CreateAsync()).GetProperty("id").GetString()!;
        (string Mutation, object Input)[] changes =
        [
            ("changeCharacterSecret", new { id, title = "Mine" }),
            ("setCharacterSecretRelease", new { id, isReleased = true }),
            ("setCharacterSecretRelease", new { id, isReleased = false }),
            ("deleteCharacterSecret", new { id }),
            ("restoreCharacterSecret", new { id }),
        ];

        foreach (var client in new[] { _gameMaster, _fellow, _playingAdministrator, _administrator })
        {
            foreach (var (mutation, input) in changes)
            {
                var result = await SendAsync(client, mutation, input, "__typename");

                AssertRefused(result, "NOT_FOUND");
                Assert.Contains("The character secret was not found.", result.GetRawText(), StringComparison.Ordinal);
            }
        }

        var create = new { characterId = _character, title = "Mine" };
        AssertRefused(await SendAsync(_gameMaster, "createCharacterSecret", create, "__typename"), "FORBIDDEN");
        AssertRefused(await SendAsync(_fellow, "createCharacterSecret", create, "__typename"), "FORBIDDEN");
        AssertRefused(await SendAsync(_administrator, "createCharacterSecret", create, "__typename"), "NOT_FOUND");
        var kept = Assert.Single(await ReadAsync(_owner));
        Assert.Equal(
            ("The heir", false), (kept.GetProperty("title").GetString(), kept.GetProperty("isReleased").GetBoolean()));
    }

    [Fact]
    public async Task AnInvalidSecretIsAnErrorOfTheForm()
    {
        var result = await SendAsync(
            _owner, "createCharacterSecret", new { characterId = _character, title = " " }, "errors { ... on Error { message } }");

        Assert.Contains("must not be empty", result.GetRawText(), StringComparison.Ordinal);
        Assert.False(result.TryGetProperty("errors", out _));
    }

    [Fact]
    public async Task TheGameMasterIsNotifiedWithoutTheContentAndAPrivateSecretLeavesNoTrace()
    {
        var id = (await CreateAsync()).GetProperty("id").GetString()!;
        Assert.Equal(0, (await CenterAsync()).GetProperty("totalCount").GetInt32());

        await MutateAsync("setCharacterSecretRelease", new { id, isReleased = true });

        var center = await CenterAsync();
        Assert.DoesNotContain("heir", center.GetRawText(), StringComparison.OrdinalIgnoreCase);
        var shown = Assert.Single(center.GetProperty("notifications").EnumerateArray());
        Assert.Equal(
            ("SECRET_RELEASED", "Gus"), (shown.GetProperty("kind").GetString(), shown.GetProperty("actorName").GetString()));
        var character = shown.GetProperty("character");
        Assert.Equal(
            (_character, "Mira", false),
            (character.GetProperty("characterId").GetString(), character.GetProperty("name").GetString(),
                character.GetProperty("isDeleted").GetBoolean()));
        var session = shown.GetProperty("session");
        Assert.Equal(
            (BookClient.ToGuid(_character), "Mira", true),
            (BookClient.ToGuid(session.GetProperty("sessionId").GetString()!), session.GetProperty("title").GetString(),
                session.GetProperty("isDeleted").GetBoolean()));
        var old = await _gameMaster.GraphQLAsync("{ myNotifications { kind } }");
        Assert.Empty(old.GetProperty("data").GetProperty("myNotifications").EnumerateArray());

        await MutateAsync("setCharacterSecretRelease", new { id, isReleased = false });
        Assert.Equal(0, (await CenterAsync()).GetProperty("totalCount").GetInt32());
    }

    [Fact]
    public async Task LeavingAndComingBackMakesASecretPrivate()
    {
        var id = (await CreateAsync()).GetProperty("id").GetString()!;
        await MutateAsync("setCharacterSecretRelease", new { id, isReleased = true });

        await SendCheckedAsync(_owner, "removeCharacterFromCampaign", new { id = _character });
        await SendCheckedAsync(_owner, "assignCharacter", new { id = _character, campaignId = _campaign });

        Assert.Empty(await ReadAsync(_gameMaster));
        Assert.False(Assert.Single(await ReadAsync(_owner)).GetProperty("isReleased").GetBoolean());
        Assert.Equal(0, (await CenterAsync()).GetProperty("totalCount").GetInt32());
    }

    [Fact]
    public async Task NoToolOfAnAgentReturnsASecretNotEvenForItsAuthor()
    {
        var id = (await CreateAsync()).GetProperty("id").GetString()!;

        foreach (var isReleased in new[] { false, true })
        {
            await MutateAsync("setCharacterSecretRelease", new { id, isReleased });
            foreach (var client in new[] { _owner, _gameMaster })
            {
                var characterId = BookClient.ToGuid(_character);
                var campaignId = BookClient.ToGuid(_campaign);
                foreach (var answer in new[]
                         {
                             await client.CallToolAsync("get_character", new { characterId }),
                             await client.CallToolAsync("get_character_play", new { characterId }),
                             await client.CallToolAsync("list_campaign_characters", new { campaignId }),
                         })
                {
                    Assert.Contains($"{characterId}", answer.GetRawText(), StringComparison.Ordinal);
                    Assert.DoesNotContain("heir", answer.GetRawText(), StringComparison.OrdinalIgnoreCase);
                    Assert.DoesNotContain("secret", answer.GetRawText(), StringComparison.OrdinalIgnoreCase);
                }
            }
        }
    }

    private static void AssertRefused(JsonElement result, string code)
    {
        Assert.True(result.TryGetProperty("errors", out var errors), result.GetRawText());
        Assert.Equal(code, errors[0].GetProperty("extensions").GetProperty("code").GetString());
    }

    private static Task<JsonElement> SendAsync(HttpClient client, string mutation, object input, string selection) =>
        client.GraphQLAsync(
            $$"""
            mutation($input: {{char.ToUpperInvariant(mutation[0])}}{{mutation[1..]}}Input!) {
              {{mutation}}(input: $input) { {{selection}} }
            }
            """,
            new { input },
            allowErrors: true);

    private static async Task<JsonElement> SendCheckedAsync(
        HttpClient client, string mutation, object input, string selection = "")
    {
        var result = await SendAsync(client, mutation, input, $"{selection} errors {{ ... on Error {{ message }} }}");
        Assert.False(result.TryGetProperty("errors", out _), result.GetRawText());
        var payload = result.GetProperty("data").GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.GetRawText());

        return payload;
    }

    private async Task<JsonElement> MutateAsync(string mutation, object input) =>
        (await SendCheckedAsync(_owner, mutation, input, $"characterSecret {{ {Fields} }}")).GetProperty("characterSecret");

    private Task<JsonElement> CreateAsync() =>
        MutateAsync(
            "createCharacterSecret", new { characterId = _character, title = "The heir", text = "I am the lost heir." });

    private async Task<JsonElement> QueryAsync(HttpClient client) =>
        (await client.GraphQLAsync(
            $$"""query($id: ID!) { character(id: $id) { updatedAt secrets { {{Fields}} } } }""", new { id = _character }))
        .GetProperty("data").GetProperty("character");

    private async Task<JsonElement[]> ReadAsync(HttpClient client) =>
        [.. (await QueryAsync(client)).GetProperty("secrets").EnumerateArray()];

    private async Task<string?> ReadUpdatedAtAsync() => (await QueryAsync(_gameMaster)).GetProperty("updatedAt").GetString();

    private async Task<JsonElement> CenterAsync() =>
        (await _gameMaster.GraphQLAsync(
            """
            {
              notificationCenter {
                totalCount
                notifications {
                  kind actorName session { sessionId title isDeleted } character { characterId name isDeleted }
                }
              }
            }
            """))
        .GetProperty("data").GetProperty("notificationCenter");
}
