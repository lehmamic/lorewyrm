using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Appearances;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.IntegrationTests.Api;
using DmTool.Testing;
using Microsoft.Extensions.DependencyInjection;
using NodaTime;

namespace DmTool.IntegrationTests.Compendium;

public sealed class ReplacementRunApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Former = "dnd-2024:monster:bog-toad";
    private const string Renamed = "dnd-2024:monster:cave-toad";
    private const string Link = $"[toad](entry:{Former})";
    private const string RenamedLink = $"[toad](entry:{Renamed})";

    private const string Runs =
        """
        {
          migrationRuns {
            id status trigger targetVersion causeName canBeTakenBack replacements { from to }
            counts { migrated failed reverted changedSince }
          }
        }
        """;

    private static readonly Instant Now = WorldFactory.CreatedAt;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task OneRunRewritesEveryCollectionAndAnAdministratorTakesItBack()
    {
        using var administrator = factory.CreateAdministratorClient();
        await WaitForStartupRunsAsync(administrator);
        var documents = await SeedAsync();

        await UploadRenamingPackAsync(administrator);
        var run = await WaitForRunAsync(administrator, "COMPLETED");

        Assert.Equal(
            ("REPLACED_ENTRIES", "9.0.0", Former, Renamed, 8, 0),
            (run.GetProperty("trigger").GetString(), run.GetProperty("targetVersion").GetString(),
                run.GetProperty("replacements")[0].GetProperty("from").GetString(),
                run.GetProperty("replacements")[0].GetProperty("to").GetString(),
                run.GetProperty("counts").GetProperty("migrated").GetInt32(),
                run.GetProperty("counts").GetProperty("failed").GetInt32()));
        Assert.False(string.IsNullOrEmpty(run.GetProperty("causeName").GetString()));
        Assert.Equal(
            [RenamedLink, RenamedLink, Renamed, RenamedLink, Renamed, RenamedLink, RenamedLink, RenamedLink],
            await ReadAsync(documents));

        var plugins = (await administrator.GraphQLAsync("{ rulePlugins { systemId replacedEntries { from to } } }"))
            .GetProperty("data").GetProperty("rulePlugins").EnumerateArray();
        Assert.Contains(
            (Former, Renamed),
            plugins.Single(plugin => plugin.GetProperty("systemId").GetString() == "dnd-2024")
                .GetProperty("replacedEntries").EnumerateArray()
                .Select(pair => (pair.GetProperty("from").GetString(), pair.GetProperty("to").GetString())));

        using (var other = factory.CreateClientFor(Guid.NewGuid().ToString()))
        {
            foreach (var query in new[]
                     {
                         "{ migrationRuns { id } }",
                         "query($id: ID!) { migrationRun(id: $id) { run { id } } }",
                         "mutation($id: ID!) { revertMigrationRun(input: { id: $id }) { errors { __typename } } }",
                     })
            {
                var refused = await other.GraphQLAsync(query, new { id = run.GetProperty("id").GetString() }, allowErrors: true);
                Assert.Equal("FORBIDDEN", refused.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
            }
        }

        await administrator.GraphQLAsync(
            "mutation($id: ID!) { revertMigrationRun(input: { id: $id }) { migrationRun { status } } }",
            new { id = run.GetProperty("id").GetString() });
        var reverted = await WaitForRunAsync(administrator, "REVERTED");

        Assert.Equal(8, reverted.GetProperty("counts").GetProperty("reverted").GetInt32());
        Assert.Equal([Link, Link, Former, Link, Former, Link, Link, Link], await ReadAsync(documents));
    }

    private async Task<Documents> SeedAsync()
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var services = scope.ServiceProvider;
        var owner = UserId.New();
        var entry = CompendiumEntryId.From(Former);

        var world = World.CreateOwn(owner, "Aerthos", Link, Appearance.Default, Now);
        await services.GetRequiredService<IWorldRepository>().AddAsync(world, Token);
        var campaign = Campaign.Start(
            world, owner, CampaignKind.Campaign, "The Sunken Crown", Link, RuleSystemCatalog.Get(RuleSystemCatalog.DnD2024),
            1, 1, Party.Empty, Rhythm.ByArrangement, Appearance.Default, Now);
        await services.GetRequiredService<ICampaignRepository>().AddAsync(campaign, Token);

        var state = $$$"""{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[{"id":"{{{Former}}}"}]}""";
        var character = Character.StartForCampaign(
            campaign.Id, owner, RuleSystemCatalog.DnD2024, "create", "class", state, PluginVersion.From("1.0.0"), Now);
        await services.GetRequiredService<ICharacterRepository>().AddAsync(character, Token);

        var statblock = Statblock.Create(campaign.Id, "Toad", "{}", Link, PluginVersion.From("1.0.0"), Now, entry);
        statblock.Delete(Now);
        await services.GetRequiredService<IStatblockRepository>().AddAsync(statblock, Token);

        var article = Article.Create(ContentLanguage.English, ArticleScope.OfWorld(world.Id), "Swamp", ArticleCategory.Person, null, Link, Now);
        await services.GetRequiredService<IArticleRepository>().AddAsync(article, Token);

        var encounter = Encounter.Create(campaign.Id, "Ambush", [], null, Now);
        encounter.ChangeCombatants(
            [new Combatant(CombatantId.New(), "Toad", CombatantSource.OfEntry(entry), CombatantSide.Enemy, 1, [])], Now);
        await services.GetRequiredService<IEncounterRepository>().AddAsync(encounter, Token);

        var session = Session.Create(campaign.Id, "One", null, Now);
        session.ChangeNotes(Link, Now);
        await services.GetRequiredService<ISessionRepository>().AddAsync(session, Token);

        var log = SessionLog.Create(session, owner, SessionLogKind.GameMaster, Link, null, null, Now);
        await services.GetRequiredService<ISessionLogRepository>().AddAsync(log, Token);

        return new Documents(world.Id, campaign.Id, character.Id, statblock.Id, article.Id, encounter.Id, session.Id, log.Id);
    }

    private async Task<string?[]> ReadAsync(Documents ids)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var services = scope.ServiceProvider;
        var world = (await services.GetRequiredService<IWorldRepository>().FindByIdAsync(ids.World, Token))!;
        var campaign = (await services.GetRequiredService<ICampaignRepository>().FindByIdAsync(ids.Campaign, Token))!;
        var character = (await services.GetRequiredService<ICharacterRepository>().FindByIdAsync(ids.Character, Token))!;
        var statblock = (await services.GetRequiredService<IStatblockRepository>().FindByIdAsync(ids.Statblock, Token))!;
        var article = (await services.GetRequiredService<IArticleRepository>().FindByIdAsync(ids.Article, Token))!;
        var encounter = (await services.GetRequiredService<IEncounterRepository>().FindByIdAsync(ids.Encounter, Token))!;
        var session = (await services.GetRequiredService<ISessionRepository>().FindByIdAsync(ids.Session, Token))!;
        var log = (await services.GetRequiredService<ISessionLogRepository>().FindByIdAsync(ids.Log, Token))!;

        Assert.Equal((Now, Now), (article.CreatedAt, statblock.UpdatedAt));
        var draft = JsonNode.Parse(character.Draft!.State)!["entries"]![0]!["id"]!.GetValue<string>();

        return
        [
            world.Description,
            campaign.Pitch,
            draft,
            statblock.Notes,
            encounter.Combatants[0].Source.EntryId?.Value,
            article.Text().Summary,
            session.Run.Value.Notes,
            log.Text,
        ];
    }

    private static async Task UploadRenamingPackAsync(HttpClient administrator)
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var pack = JsonNode.Parse(sample.Pack)!;
        pack["manifest"]!["version"] = "9.0.0";
        pack["entries"]!.AsArray().Single(entry => entry!["id"]!.GetValue<string>() == Renamed)!["replaces"] =
            new JsonArray(Former);
        using var content = new ByteArrayContent(ContentPackArchive.Of(sample with { Pack = pack.ToJsonString() }));
        content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        using var upload = await administrator.PostAsync("/admin/content-packs", content, Token);
        Assert.True(upload.IsSuccessStatusCode, await upload.Content.ReadAsStringAsync(Token));
    }

    // The install run of the plugin would also migrate the character of version 1.0.0 and apply the replacement to it.
    private static async Task WaitForStartupRunsAsync(HttpClient administrator)
    {
        for (var attempt = 0; attempt < 60; attempt++)
        {
            var runs = (await administrator.GraphQLAsync(Runs)).GetProperty("data").GetProperty("migrationRuns").EnumerateArray().ToArray();
            if (runs.Any(run => run.GetProperty("trigger").GetString() == "INSTALL" && run.GetProperty("status").GetString() == "COMPLETED")
                && runs.All(run => run.GetProperty("status").GetString() is not ("PENDING" or "RUNNING")))
            {
                return;
            }

            await Task.Delay(TimeSpan.FromMilliseconds(500), Token);
        }

        throw new TimeoutException("The migration runs of the start did not finish.");
    }

    private static async Task<JsonElement> WaitForRunAsync(HttpClient administrator, string status)
    {
        for (var attempt = 0; attempt < 60; attempt++)
        {
            var runs = (await administrator.GraphQLAsync(Runs)).GetProperty("data").GetProperty("migrationRuns");
            var run = runs.EnumerateArray()
                .FirstOrDefault(candidate => candidate.GetProperty("trigger").GetString() == "REPLACED_ENTRIES"
                    && candidate.GetProperty("status").GetString() == status
                    && candidate.GetProperty("replacements").EnumerateArray().Any(pair => pair.GetProperty("from").GetString() == Former));
            if (run.ValueKind != JsonValueKind.Undefined)
            {
                return run;
            }

            await Task.Delay(TimeSpan.FromMilliseconds(500), Token);
        }

        throw new TimeoutException($"No migration run became {status}.");
    }

    private sealed record Documents(
        WorldId World,
        CampaignId Campaign,
        CharacterId Character,
        StatblockId Statblock,
        ArticleId Article,
        EncounterId Encounter,
        SessionId Session,
        SessionLogId Log);
}
