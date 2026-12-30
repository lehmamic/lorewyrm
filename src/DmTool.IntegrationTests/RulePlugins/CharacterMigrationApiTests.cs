using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.RulePlugins.Commands.RemoveSupersededRulePlugins;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;
using Mediator;
using Microsoft.Extensions.DependencyInjection;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class CharacterMigrationApiTests : IAsyncLifetime
{
    private const string FormerScript =
        """
        definePlugin({
          deriveStats: (character) => ({ values: character.values }),
          resolveRoll: () => null,
          describeRolls: () => [],
          describeStatblock: () => ({ summary: '', facts: [], scores: [], sections: [], values: {} }),
        });
        """;

    private const string FormerPack =
        """
        {
          "entries": [
            { "id": "migrating:origin:hills", "type": "origin", "name": { "en": "Hills", "de": "Hügel" }, "data": { "bonus": 1 } }
          ],
          "workflows": [
            { "id": "create", "kind": "create", "label": { "en": "Create", "de": "Erstellen" }, "steps": [
              { "id": "values", "kind": "text", "label": { "en": "Values", "de": "Werte" } }
            ] }
          ],
          "statblock": {
            "entryTypes": ["creature"],
            "fields": [
              { "id": "toughness", "label": { "en": "Toughness", "de": "Zähigkeit" }, "widget": "number", "default": 3 }
            ]
          }
        }
        """;

    private const string CharacterFields =
        "stateVersion state play migrationHold { reason targetVersion } pendingRuleSystemUpgrade { toVersion }";

    private const string Runs =
        "{ migrationRuns { id status ruleSystemId trigger targetVersion ruleSystemName canBeTakenBack counts { migrated failed reverted changedSince } } }";

    private static readonly string Fixture =
        Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "migrating", "dist");

    private readonly ApiFactory _factory = new() { PackPath = string.Empty };

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await _factory.InitializeAsync();
        await UploadAsync(await ArchiveAsync(
            "1.0.0", "1.11", Encoding.UTF8.GetBytes(FormerScript), Encoding.UTF8.GetBytes(FormerPack)));
    }

    public async ValueTask DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task AnInstallMigratesInTheBackgroundAndAnAdministratorTakesItBack()
    {
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var sound = await CreateCharacterAsync(player, "Mira");
        var broken = await CreateCharacterAsync(player, "Broken", unmigratable: true);

        await UploadCurrentAsync("1.1.0");
        using var administrator = _factory.CreateAdministratorClient();
        var run = await WaitForRunAsync(administrator, "COMPLETED");

        Assert.Equal(
            ("INSTALL", "1.1.0", 1, 1),
            (run.GetProperty("trigger").GetString(), run.GetProperty("targetVersion").GetString(),
                run.GetProperty("counts").GetProperty("migrated").GetInt32(),
                run.GetProperty("counts").GetProperty("failed").GetInt32()));
        var migrated = await ReadAsync(player, sound);
        Assert.Equal("1.1.0", migrated.GetProperty("stateVersion").GetString());
        Assert.Contains("\"strength\":9", migrated.GetProperty("state").GetString(), StringComparison.Ordinal);
        Assert.Contains("\"health\":2", migrated.GetProperty("play").GetString(), StringComparison.Ordinal);
        var failed = await ReadAsync(player, broken);
        Assert.Equal(("1.0.0", "FAILED"),
            (failed.GetProperty("stateVersion").GetString(), failed.GetProperty("migrationHold").GetProperty("reason").GetString()));

        var refused = await player.GraphQLAsync(Runs, allowErrors: true);
        Assert.True(refused.TryGetProperty("errors", out _));
        var detail = await administrator.GraphQLAsync(
            "query($id: ID!) { migrationRun(id: $id) { items { name outcome kind message } } }",
            new { id = run.GetProperty("id").GetString() });
        var item = Assert.Single(detail.GetProperty("data").GetProperty("migrationRun").GetProperty("items").EnumerateArray());
        Assert.Equal(("Broken", "FAILED"), (item.GetProperty("name").GetString(), item.GetProperty("outcome").GetString()));

        var reverted = await administrator.GraphQLAsync(
            """
            mutation($id: ID!) {
              revertMigrationRun(input: { id: $id }) { migrationRun { status } errors { ... on Error { message } } }
            }
            """,
            new { id = run.GetProperty("id").GetString() });
        Assert.Equal(JsonValueKind.Null, reverted.GetProperty("data").GetProperty("revertMigrationRun").GetProperty("errors").ValueKind);
        await WaitForRunAsync(administrator, "REVERTED");

        var restored = await ReadAsync(player, sound);
        Assert.Equal(("1.0.0", "TAKEN_BACK"),
            (restored.GetProperty("stateVersion").GetString(), restored.GetProperty("migrationHold").GetProperty("reason").GetString()));
        Assert.Contains("\"might\":9", restored.GetProperty("state").GetString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task TheReplacedVersionGoesAfterTheMigrationAndWhenAStudioThatRunsTheNewOneIsPublished()
    {
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var sound = await CreateCharacterAsync(player, "Mira");
        var broken = await CreateCharacterAsync(player, "Broken", unmigratable: true);
        using var administrator = _factory.CreateAdministratorClient();
        await _factory.PublishStudioAsync("0.10.0", "1.11");

        await UploadCurrentAsync("1.1.0");
        await WaitForRunAsync(administrator, "COMPLETED");
        await RemoveSupersededAsync();
        Assert.Equal(
            [("1.1.0", null, null, 0), ("1.0.0", "KEPT_FOR_STUDIO", "0.10.0", 0)], await ListVersionsAsync(administrator));

        await _factory.PublishStudioAsync("0.11.0", "1.14");
        await RemoveSupersededAsync();

        Assert.Equal([("1.1.0", null, null, 0)], await ListVersionsAsync(administrator));
        player.DefaultRequestHeaders.Add("X-Plugin-Api", "1.11");
        foreach (var id in new[] { sound, broken })
        {
            var read = (await player.GraphQLAsync(
                    "query($id: ID!) { character(id: $id) { state rulePlugin { version } rulePluginNeedsClientUpdate } }", new { id }))
                .GetProperty("data").GetProperty("character");
            Assert.Equal(JsonValueKind.Null, read.GetProperty("rulePlugin").ValueKind);
            Assert.True(read.GetProperty("rulePluginNeedsClientUpdate").GetBoolean());
            Assert.Contains(id == sound ? "\"strength\":9" : "\"might\":9", read.GetProperty("state").GetString(), StringComparison.Ordinal);
        }
    }

    [Fact]
    public async Task TheReplacedVersionGoesByItselfWhenTheMigrationIsDone()
    {
        await _factory.PublishStudioAsync("0.11.0", "1.14");
        using var administrator = _factory.CreateAdministratorClient();

        await UploadCurrentAsync("1.1.0");

        for (var attempt = 0; attempt < 60 && (await ListVersionsAsync(administrator)).Length > 1; attempt++)
        {
            await Task.Delay(TimeSpan.FromMilliseconds(500), Token);
        }

        Assert.Equal([("1.1.0", null, null, 0)], await ListVersionsAsync(administrator));
    }

    [Fact]
    public async Task ADryRunAnswersWhatTheInstallThenDoesAndWritesNothing()
    {
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString());
        await CreateCharacterAsync(player, "Mira");
        await CreateCharacterAsync(player, "Broken Bruno", unmigratable: true);
        await CreateStatblockAsync(player);
        using var administrator = _factory.CreateAdministratorClient();
        await WaitUntilIdleAsync(administrator);
        var before = await SnapshotAsync();
        using var publisher = _factory.CreateClientFor(Guid.NewGuid().ToString(), "Release");
        publisher.DefaultRequestHeaders.Add(TestAuthenticationHandler.RealmRoleHeader, "package-publisher");

        var (status, body) = await publisher.UploadPackageAsync(await CurrentArchiveAsync("1.1.0"), "?dryRun=true");

        Assert.True(status == HttpStatusCode.OK, body.ToString());
        Assert.Equal(before, await SnapshotAsync());
        Assert.DoesNotContain("Bruno", body.ToString(), StringComparison.Ordinal);
        var migration = body.GetProperty("details").GetProperty("migration");
        Assert.Equal("""{"ok":1,"failed":1,"waitingForBook":0}""", migration.GetProperty("characters").GetRawText());
        Assert.Equal("""{"ok":1,"failed":0}""", migration.GetProperty("statblocks").GetRawText());
        var failure = Assert.Single(migration.GetProperty("failures").EnumerateArray());
        Assert.Equal(["kind", "id", "stateVersion", "message"], failure.EnumerateObject().Select(property => property.Name));
        Assert.Equal(
            ("character", "1.0.0"),
            (failure.GetProperty("kind").GetString(), failure.GetProperty("stateVersion").GetString()));
        Assert.Contains("This character cannot be migrated.", failure.GetProperty("message").GetString(), StringComparison.Ordinal);

        await UploadCurrentAsync("1.1.0");
        var run = await WaitForRunAsync(administrator, "COMPLETED");

        Assert.Equal(
            (2, 1),
            (run.GetProperty("counts").GetProperty("migrated").GetInt32(), run.GetProperty("counts").GetProperty("failed").GetInt32()));
        var detail = await administrator.GraphQLAsync(
            "query($id: ID!) { migrationRun(id: $id) { items { subjectId outcome } } }",
            new { id = run.GetProperty("id").GetString() });
        var item = Assert.Single(detail.GetProperty("data").GetProperty("migrationRun").GetProperty("items").EnumerateArray());
        Assert.Equal(failure.GetProperty("id").GetString(), item.GetProperty("subjectId").GetString());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ADryRunTriesACharacterWithTheIdsThatTheUploadReplaces(bool inCompendium)
    {
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await CreateCharacterAsync(player, "Mira");
        using var administrator = _factory.CreateAdministratorClient();
        await WaitUntilIdleAsync(administrator);
        var archive = await RenamedArchiveAsync(inCompendium);
        var before = await SnapshotAsync();

        var (status, body) = await administrator.UploadPackageAsync(archive, "?dryRun=true");

        Assert.True(status == HttpStatusCode.OK, body.ToString());
        Assert.Equal(before, await SnapshotAsync());
        Assert.Equal(
            """{"ok":1,"failed":0,"waitingForBook":0}""",
            body.GetProperty("details").GetProperty("migration").GetProperty("characters").GetRawText());

        await UploadAsync(archive);
        await WaitUntilIdleAsync(administrator);

        var migrated = await ReadAsync(player, id);
        Assert.Equal("1.2.0", migrated.GetProperty("stateVersion").GetString());
        Assert.Contains("migrating:origin:highlands", migrated.GetProperty("state").GetString(), StringComparison.Ordinal);
        Assert.Contains("\"origins\":1", migrated.GetProperty("state").GetString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task ANewMajorWaitsForTheOwnerOfACharacterWithoutCampaign()
    {
        using var player = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await CreateCharacterAsync(player, "Mira");
        await UploadCurrentAsync("2.0.0");

        var before = await ReadAsync(player, id);
        Assert.Equal(("1.0.0", "2.0.0"),
            (before.GetProperty("stateVersion").GetString(),
                before.GetProperty("pendingRuleSystemUpgrade").GetProperty("toVersion").GetString()));

        var confirmed = await player.GraphQLAsync(
            $$"""
            mutation($id: ID!) {
              confirmCharacterRuleSystemUpgrade(input: { id: $id }) {
                character { {{CharacterFields}} }
                errors { ... on Error { message } }
              }
            }
            """,
            new { id });
        var payload = confirmed.GetProperty("data").GetProperty("confirmCharacterRuleSystemUpgrade");
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.ToString());
        var after = payload.GetProperty("character");
        Assert.Equal("2.0.0", after.GetProperty("stateVersion").GetString());
        Assert.Equal(JsonValueKind.Null, after.GetProperty("pendingRuleSystemUpgrade").ValueKind);
        Assert.Contains("\"strength\":9", after.GetProperty("state").GetString(), StringComparison.Ordinal);
    }

    private async Task RemoveSupersededAsync()
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<ISender>().Send(new RemoveSupersededRulePluginsCommand(), Token);
    }

    private static async Task<(string? Version, string? Superseded, string? KeptForStudio, int Campaigns)[]> ListVersionsAsync(
        HttpClient administrator) =>
    [
        .. (await administrator.GraphQLAsync("{ rulePluginVersions { systemId version superseded keptForStudio campaigns } }"))
            .GetProperty("data").GetProperty("rulePluginVersions").EnumerateArray()
            .Where(version => version.GetProperty("systemId").GetString() == "migrating")
            .Select(version => (
                version.GetProperty("version").GetString(), version.GetProperty("superseded").GetString(),
                version.GetProperty("keptForStudio").GetString(), version.GetProperty("campaigns").GetInt32())),
    ];

    private static async Task<JsonElement> ReadAsync(HttpClient client, string id) =>
        (await client.GraphQLAsync($"query($id: ID!) {{ character(id: $id) {{ {CharacterFields} }} }}", new { id }))
        .GetProperty("data").GetProperty("character");

    private static async Task<JsonElement> WaitForRunAsync(HttpClient administrator, string status)
    {
        for (var attempt = 0; attempt < 60; attempt++)
        {
            var runs = (await administrator.GraphQLAsync(Runs)).GetProperty("data").GetProperty("migrationRuns");
            var run = runs.EnumerateArray().FirstOrDefault(candidate =>
                candidate.GetProperty("ruleSystemId").GetString() == "migrating"
                && candidate.GetProperty("targetVersion").GetString() != "1.0.0"
                && candidate.GetProperty("status").GetString() == status);
            if (run.ValueKind != JsonValueKind.Undefined)
            {
                return run;
            }

            await Task.Delay(TimeSpan.FromMilliseconds(500), Token);
        }

        throw new TimeoutException($"No migration run became {status}.");
    }

    private static async Task<string> CreateCharacterAsync(HttpClient client, string name, bool unmigratable = false)
    {
        var started = await client.GraphQLAsync(
            """mutation { startOwnCharacter(input: { ruleSystemId: "migrating" }) { character { id } } }""");
        var id = started.GetProperty("data").GetProperty("startOwnCharacter").GetProperty("character").GetProperty("id").GetString()!;
        var state = $$$"""
            {"systemId":"migrating","level":1,"values":{"might":9},"choices":{},"entries":[{"id":"migrating:origin:hills"}],"data":{"unmigratable":{{{(unmigratable ? "true" : "false")}}}}}
            """;
        var result = await client.GraphQLAsync(
            """
            mutation($draft: SaveCharacterDraftInput!, $complete: CompleteCharacterWorkflowInput!, $play: ChangeCharacterPlayInput!) {
              saveCharacterDraft(input: $draft) { errors { ... on Error { message } } }
              completeCharacterWorkflow(input: $complete) { errors { ... on Error { message } } }
              changeCharacterPlay(input: $play) { errors { ... on Error { message } } }
            }
            """,
            new
            {
                draft = new { id, stepId = "values", state = state.Trim(), name },
                complete = new { id },
                play = new { id, patch = """{"used":{"wounds":2}}""" },
            });
        Assert.DoesNotContain("message", result.ToString(), StringComparison.Ordinal);
        return id;
    }

    private static async Task CreateStatblockAsync(HttpClient client)
    {
        var campaign = await client.GraphQLAsync(
            """
            mutation($input: CreateCampaignInput!) {
              createCampaign(input: $input) { campaign { id } errors { ... on Error { message } } }
            }
            """,
            new
            {
                input = new
                {
                    newWorld = new { kind = "OWN", name = "Aerthos", appearance = new { color = "TEAL" } },
                    kind = "CAMPAIGN",
                    name = "The Sunken Crown",
                    ruleSystemId = "migrating",
                    startLevel = 1,
                    party = new { plannedPlayers = Array.Empty<string>() },
                    rhythm = new { kind = "BY_ARRANGEMENT", slots = Array.Empty<object>() },
                    appearance = new { color = "AMBER" },
                },
            });
        var campaignId = campaign.GetProperty("data").GetProperty("createCampaign").GetProperty("campaign")
            .GetProperty("id").GetString();
        var statblock = await client.GraphQLAsync(
            """
            mutation($input: CreateStatblockInput!) {
              createStatblock(input: $input) { statblock { id } errors { ... on Error { message } } }
            }
            """,
            new { input = new { campaignId, name = "Guard", data = """{"toughness":5}""" } });
        Assert.DoesNotContain("message", statblock.ToString(), StringComparison.Ordinal);
    }

    private static async Task WaitUntilIdleAsync(HttpClient administrator)
    {
        for (var attempt = 0; attempt < 60; attempt++)
        {
            var runs = (await administrator.GraphQLAsync(Runs)).GetProperty("data").GetProperty("migrationRuns");
            if (runs.EnumerateArray().All(run => run.GetProperty("status").GetString() == "COMPLETED"))
            {
                return;
            }

            await Task.Delay(TimeSpan.FromMilliseconds(500), Token);
        }

        throw new TimeoutException("The migration runs did not finish.");
    }

    private async Task<string> SnapshotAsync()
    {
        string[] collections =
        [
            "characters", "statblocks", "migrationRuns", "migrationItems", "rulePlugins", "removedRulePlugins",
            "contentPacks", "compendiumEntries",
        ];
        var snapshot = new StringBuilder();
        foreach (var collection in collections)
        {
            var documents = await _factory.Database.GetCollection<BsonDocument>(collection)
                .Find(FilterDefinition<BsonDocument>.Empty)
                .Sort(Builders<BsonDocument>.Sort.Ascending("_id"))
                .ToListAsync(Token);
            snapshot.AppendLine(collection).AppendJoin('\n', documents.Select(document => document.ToJson())).AppendLine();
        }

        return snapshot.ToString();
    }

    private async Task UploadCurrentAsync(string version) => await UploadAsync(await CurrentArchiveAsync(version));

    private async Task<byte[]> CurrentArchiveAsync(string version) =>
        await ArchiveAsync(
            version,
            "1.14",
            await File.ReadAllBytesAsync(Path.Combine(Fixture, "system.js"), Token),
            await File.ReadAllBytesAsync(Path.Combine(Fixture, "pack.json"), Token));

    private static async Task<byte[]> RenamedArchiveAsync(bool inCompendium)
    {
        var sources = inCompendium ? """, "schemaVersion": 1, "sources": [{ "source": "migrating-free" }]""" : string.Empty;
        var highlands =
            $$"""
            {
              "id": "migrating:origin:highlands", "type": "origin", "name": { "en": "Highlands", "de": "Hochland" },
              "data": { "bonus": 1 }, "replaces": ["migrating:origin:hills"]{{sources}}
            }
            """;
        var pack = JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(Fixture, "pack.json"), Token))!;
        pack["entries"] = inCompendium ? new JsonArray() : new JsonArray(JsonNode.Parse(highlands));
        (string, byte[])[] compendium = inCompendium
            ?
            [
                ("compendium/migrating-free/pack.json", Encoding.UTF8.GetBytes($$"""
                    {
                      "manifest": {
                        "id": "migrating-free", "system": "migrating", "version": "1.0.0", "schemaVersion": 1,
                        "originalLanguage": "en", "languages": ["en", "de"],
                        "sources": [{
                          "id": "migrating-free", "kind": "srd", "name": { "en": "Free rules", "de": "Freie Regeln" },
                          "license": "CC-BY-4.0", "attribution": "Invented rules of a test."
                        }]
                      },
                      "entries": [{{highlands}}]
                    }
                    """)),
            ]
            : [];
        return await ArchiveAsync(
            "1.2.0",
            "1.17",
            await File.ReadAllBytesAsync(Path.Combine(Fixture, "system.js"), Token),
            Encoding.UTF8.GetBytes(pack.ToJsonString()),
            compendium);
    }

    private static async Task<byte[]> ArchiveAsync(
        string version, string api, byte[] script, byte[] pack, params (string, byte[])[] compendium)
    {
        var manifest = JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(Fixture, "manifest.json"), Token))!;
        (manifest["version"], manifest["api"]) = (version, api);
        return ContentPackArchive.Of(
        [
            ("manifest.json", Encoding.UTF8.GetBytes(manifest.ToJsonString())), ("system.js", script), ("pack.json", pack),
            .. compendium,
        ]);
    }

    private async Task UploadAsync(byte[] archive)
    {
        using var administrator = _factory.CreateAdministratorClient();
        var (status, body) = await administrator.UploadPackageAsync(archive);

        Assert.True(status == HttpStatusCode.OK, body.ToString());
    }
}
