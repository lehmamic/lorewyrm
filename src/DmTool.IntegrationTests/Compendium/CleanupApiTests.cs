using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Appearances;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.IntegrationTests.Api;
using DmTool.Testing;
using Microsoft.Extensions.DependencyInjection;
using NodaTime;

namespace DmTool.IntegrationTests.Compendium;

public sealed class CleanupApiTests(SamplePacksFixture fixture) : IClassFixture<SamplePacksFixture>
{
    private const string Toad = "dnd-2024:monster:cave-toad";
    private const string MarshToad = "dnd-2024:monster:marsh-toad";
    private const string FrostVeil = "dnd-2024:spell:frost-veil";

    private const string Removed =
        """
        {
          removedCompendium {
            entries { entryId isUsed replacement { entryId name } references { compendium statblocks } }
          }
        }
        """;

    private const string Delete =
        """
        mutation($ids: [RemovedContentInput!]!) {
          deleteRemovedContent(input: { items: $ids }) {
            cleanupResult { cleanupId deleted kept }
            errors { ... on Error { message } }
          }
        }
        """;

    private const string Undo =
        """
        mutation($id: UUID!) {
          undoCleanup(input: { id: $id }) { cleanupId errors { ... on Error { message } } }
        }
        """;

    private const string Replace =
        """
        mutation($entryId: String!, $replacementId: String!) {
          replaceRemovedEntry(input: { entryId: $entryId, replacementId: $replacementId }) {
            migrationRun { id trigger causeName targetVersion }
            errors { ... on Error { message } }
          }
        }
        """;

    private const string DeletePlugins =
        """
        mutation($ids: [String!]!) {
          deleteRulePluginVersions(input: { ids: $ids }) { cleanupResult { cleanupId deleted kept } }
        }
        """;

    private const string DeleteImages = "mutation { deleteOrphanedImages { cleanupResult { cleanupId deleted kept } } }";
    private const string Images = "{ orphanedImages { count bytes } }";
    private const string Plugins = "{ rulePluginVersions { pluginId systemId version api languages license isActive campaigns use } }";

    private static readonly Instant Now = WorldFactory.CreatedAt;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private ApiFactory Api => fixture.Api;

    [Fact]
    public async Task AnAdministratorReplacesDeletesAndBringsBack()
    {
        using var administrator = Api.CreateAdministratorClient();
        var (statblockId, usedImage) = await SeedAsync();
        await UploadAsync(administrator);

        await RefusesEverybodyElseAsync();
        await DeletesWhatIsUnusedAndUndoesItAsync(administrator);
        await ReplacesWhatIsUsedAsync(administrator, statblockId);
        await DeletesOrphanedImagesAsync(administrator, usedImage);
        await KeepsAPluginVersionWithACampaignAsync(administrator);
    }

    private async Task RefusesEverybodyElseAsync()
    {
        using var other = Api.CreateClientFor(Guid.NewGuid().ToString());
        (string Query, object? Variables)[] requests =
        [
            (Delete, new { ids = Entries(FrostVeil) }),
            (Undo, new { id = Guid.CreateVersion7() }),
            (Replace, new { entryId = Toad, replacementId = MarshToad }),
            (DeletePlugins, new { ids = new[] { "dnd-2024@1.0.0" } }),
            (DeleteImages, null),
            (Images, null),
            (Plugins, null),
        ];
        foreach (var (query, variables) in requests)
        {
            var refused = await other.GraphQLAsync(query, variables, allowErrors: true);
            Assert.Equal("FORBIDDEN", refused.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
        }
    }

    private static async Task DeletesWhatIsUnusedAndUndoesItAsync(HttpClient administrator)
    {
        Assert.Equal([(Toad, true), (FrostVeil, false)], await ReadEntriesAsync(administrator));

        var cleanup = Result(await SendAsync(administrator, Delete, new { ids = Entries(Toad, FrostVeil) }), "deleteRemovedContent");

        Assert.Equal((1, 1), Counts(cleanup));
        Assert.Equal([(Toad, true)], await ReadEntriesAsync(administrator));

        var id = cleanup.GetProperty("cleanupId").GetGuid();
        var undone = (await SendAsync(administrator, Undo, new { id })).GetProperty("undoCleanup");
        Assert.Equal(id, undone.GetProperty("cleanupId").GetGuid());
        Assert.Equal([(Toad, true), (FrostVeil, false)], await ReadEntriesAsync(administrator));

        var again = (await SendAsync(administrator, Undo, new { id })).GetProperty("undoCleanup");
        Assert.NotEmpty(again.GetProperty("errors")[0].GetProperty("message").GetString()!);
    }

    private async Task ReplacesWhatIsUsedAsync(HttpClient administrator, StatblockId statblockId)
    {
        var wrong = (await SendAsync(administrator, Replace, new { entryId = Toad, replacementId = "dnd-2024:spell:ember-dart" }))
            .GetProperty("replaceRemovedEntry");
        Assert.NotEmpty(wrong.GetProperty("errors")[0].GetProperty("message").GetString()!);

        var run = (await SendAsync(administrator, Replace, new { entryId = Toad, replacementId = MarshToad }))
            .GetProperty("replaceRemovedEntry").GetProperty("migrationRun");
        Assert.Equal("CHOSEN_REPLACEMENT", run.GetProperty("trigger").GetString());
        Assert.Equal("Marsh Toad", run.GetProperty("targetVersion").GetString());
        await WaitForAsync(administrator, run.GetProperty("id").GetString()!);

        await using (var scope = Api.Services.CreateAsyncScope())
        {
            var statblock = await scope.ServiceProvider.GetRequiredService<IStatblockRepository>().FindByIdAsync(statblockId, Token);
            Assert.Equal($"[toad](entry:{MarshToad})", statblock!.Notes);
        }

        var toad = (await SendAsync(administrator, Removed)).GetProperty("removedCompendium").GetProperty("entries")
            .EnumerateArray().Single(entry => entry.GetProperty("entryId").GetString() == Toad);
        Assert.False(toad.GetProperty("isUsed").GetBoolean());
        Assert.Equal(MarshToad, toad.GetProperty("replacement").GetProperty("entryId").GetString());

        var cleanup = Result(await SendAsync(administrator, Delete, new { ids = Entries(Toad) }), "deleteRemovedContent");
        Assert.Equal((1, 0), Counts(cleanup));
    }

    private async Task DeletesOrphanedImagesAsync(HttpClient administrator, ImageId usedImage)
    {
        await using var scope = Api.Services.CreateAsyncScope();
        var images = scope.ServiceProvider.GetRequiredService<IImageStore>();
        var before = (await images.ListAsync(Token)).Count;
        Assert.Equal(1, (await SendAsync(administrator, Images)).GetProperty("orphanedImages").GetProperty("count").GetInt32());

        var cleanup = Result(await SendAsync(administrator, DeleteImages), "deleteOrphanedImages");

        Assert.Equal((1, 0), Counts(cleanup));
        Assert.True(await images.ExistsAsync(usedImage, Token));
        Assert.Equal(before - 1, (await images.ListAsync(Token)).Count);

        await SendAsync(administrator, Undo, new { id = cleanup.GetProperty("cleanupId").GetGuid() });
        Assert.Equal(before, (await images.ListAsync(Token)).Count);
    }

    private static async Task KeepsAPluginVersionWithACampaignAsync(HttpClient administrator)
    {
        var plugin = (await SendAsync(administrator, Plugins)).GetProperty("rulePluginVersions").EnumerateArray()
            .First(version => version.GetProperty("campaigns").GetInt32() > 0);
        Assert.Equal("CAMPAIGNS", plugin.GetProperty("use").GetString());
        Assert.Equal("dnd-2024", plugin.GetProperty("systemId").GetString());
        Assert.NotEmpty(plugin.GetProperty("api").GetString()!);
        Assert.NotEmpty(plugin.GetProperty("license").GetString()!);
        Assert.NotEqual(0, plugin.GetProperty("languages").GetArrayLength());
        Assert.True(plugin.GetProperty("isActive").GetBoolean());

        var cleanup = Result(
            await SendAsync(administrator, DeletePlugins, new { ids = new[] { plugin.GetProperty("pluginId").GetString() } }),
            "deleteRulePluginVersions");

        Assert.Equal((0, 1), Counts(cleanup));
        Assert.Equal(JsonValueKind.Null, cleanup.GetProperty("cleanupId").ValueKind);
    }

    private async Task<(StatblockId StatblockId, ImageId UsedImage)> SeedAsync()
    {
        await using var scope = Api.Services.CreateAsyncScope();
        var services = scope.ServiceProvider;
        var owner = UserId.New();

        var images = services.GetRequiredService<IImageStore>();
        var uploadedAt = SystemClock.Instance.GetCurrentInstant() - Duration.FromDays(2);
        var (cover, orphan) = (ImageId.New(), ImageId.New());
        foreach (var id in new[] { cover, orphan })
        {
            await images.SaveAsync(new StoredImage(id, "image/png", [1, 2, 3], owner, uploadedAt), Token);
        }

        var world = World.CreateOwn(owner, "Aerthos", null, Appearance.Default with { CoverImageId = cover }, Now);
        await services.GetRequiredService<IWorldRepository>().AddAsync(world, Token);
        var campaign = Campaign.Start(
            world, owner, CampaignKind.Campaign, "The Sunken Crown", null, RuleSystemCatalog.Get(RuleSystemCatalog.DnD2024),
            1, 1, Party.Empty, Rhythm.ByArrangement, Appearance.Default, Now);
        await services.GetRequiredService<ICampaignRepository>().AddAsync(campaign, Token);

        var statblock = Statblock.Create(
            campaign.Id, "Toad", "{}", $"[toad](entry:{Toad})", PluginVersion.From("1.0.0"), Now, CompendiumEntryId.From(Toad));
        await services.GetRequiredService<IStatblockRepository>().AddAsync(statblock, Token);
        return (statblock.Id, cover);
    }

    private static async Task UploadAsync(HttpClient administrator)
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var pack = JsonNode.Parse(sample.Pack)!;
        pack["manifest"]!["version"] = "9.0.0";
        var entries = pack["entries"]!.AsArray();
        entries.Remove(entries.Single(entry => entry!["id"]!.GetValue<string>() == FrostVeil));
        var toad = entries.Single(entry => entry!["id"]!.GetValue<string>() == Toad)!;
        toad["id"] = MarshToad;
        toad["name"] = new JsonObject { ["en"] = "Marsh Toad", ["de"] = "Sumpfkröte" };
        using var content = new ByteArrayContent(ContentPackArchive.Of(sample with { Pack = pack.ToJsonString() }));
        content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        using var upload = await administrator.PostAsync("/admin/content-packs", content, Token);
        Assert.True(upload.IsSuccessStatusCode, await upload.Content.ReadAsStringAsync(Token));
    }

    private static async Task WaitForAsync(HttpClient administrator, string runId)
    {
        for (var attempt = 0; attempt < 60; attempt++)
        {
            var runs = (await SendAsync(administrator, "{ migrationRuns { id status } }")).GetProperty("migrationRuns");
            if (runs.EnumerateArray().Any(run =>
                    run.GetProperty("id").GetString() == runId && run.GetProperty("status").GetString() == "COMPLETED"))
            {
                return;
            }

            await Task.Delay(TimeSpan.FromMilliseconds(500), Token);
        }

        throw new TimeoutException("The chosen replacement was not completed.");
    }

    private static async Task<(string?, bool)[]> ReadEntriesAsync(HttpClient administrator) =>
    [
        .. (await SendAsync(administrator, Removed)).GetProperty("removedCompendium").GetProperty("entries").EnumerateArray()
            .Select(entry => (entry.GetProperty("entryId").GetString(), entry.GetProperty("isUsed").GetBoolean())),
    ];

    private static object[] Entries(params string[] ids) => [.. ids.Select(entryId => new { entryId })];

    private static JsonElement Result(JsonElement data, string mutation) => data.GetProperty(mutation).GetProperty("cleanupResult");

    private static (int Deleted, int Kept) Counts(JsonElement cleanup) =>
        (cleanup.GetProperty("deleted").GetInt32(), cleanup.GetProperty("kept").GetInt32());

    private static async Task<JsonElement> SendAsync(HttpClient client, string query, object? variables = null) =>
        (await client.GraphQLAsync(query, variables)).GetProperty("data");
}
