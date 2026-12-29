using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Infrastructure.Persistence.RulePlugins;
using DmTool.Domain.Users;
using DmTool.Testing;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoRulePluginRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresAndLoadsAPlugin()
    {
        var (repository, _) = await CreateAsync();
        var plugin = Plugin("1.2.0");

        await repository.AddAsync(plugin, Token);
        var loaded = await repository.FindByIdAsync(plugin.Id, Token);

        Assert.NotNull(loaded);
        Assert.Equal(plugin.Manifest.SystemId, loaded.Manifest.SystemId);
        Assert.Equal(plugin.Manifest.Version, loaded.Manifest.Version);
        Assert.Equal(plugin.Manifest.Api, loaded.Manifest.Api);
        Assert.Equal(plugin.Manifest.Name, loaded.Manifest.Name);
        Assert.Equal(plugin.Manifest.Languages, loaded.Manifest.Languages);
        Assert.Equal(plugin.ManifestJson, loaded.ManifestJson);
        Assert.Equal(plugin.Script, loaded.Script);
        Assert.Equal(plugin.Pack, loaded.Pack);
        Assert.Equal(plugin.ContentHash, loaded.ContentHash);
        Assert.Equal(plugin.InstalledAt, loaded.InstalledAt);
    }

    [Fact]
    public async Task ListsPluginsBySystem()
    {
        var (repository, _) = await CreateAsync();
        await repository.AddAsync(Plugin("1.0.0"), Token);
        await repository.AddAsync(Plugin("2.0.0"), Token);

        Assert.Equal(2, (await repository.ListBySystemAsync(RuleSystemCatalog.DnD2024, Token)).Count);
        Assert.Empty(await repository.ListBySystemAsync(RuleSystemId.From("mausritter"), Token));
        Assert.Equal(2, (await repository.ListAsync(Token)).Count);
    }

    [Fact]
    public async Task KeepsOneDocumentPerSystemAndVersion()
    {
        var (repository, database) = await CreateAsync();
        var plugin = Plugin("1.0.0");
        await repository.AddAsync(plugin, Token);
        var copy = RulePluginDocument.From(plugin) with { Id = "dnd-2024@copy" };

        await Assert.ThrowsAsync<MongoWriteException>(() =>
            database.GetCollection<RulePluginDocument>(RulePluginDocument.CollectionName)
                .InsertOneAsync(copy, cancellationToken: Token));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task RemovingAPluginKeepsOnlyNumberAndChecksum(bool isCached)
    {
        var (repository, database) = await CreateAsync();
        var (old, current) = (Plugin("1.0.0"), Plugin("1.1.0"));
        await repository.AddAsync(old, Token);
        await repository.AddAsync(current, Token);
        if (isCached)
        {
            await repository.ListAsync(Token);
        }

        Assert.Null(await repository.FindRemovedAsync(old.Id, Token));
        var removed = RemovedRulePlugin.From(new RulePluginReplacement(old, current), [], WorldFactory.CreatedAt);
        await repository.RemoveAsync(removed, Token);
        await repository.RemoveAsync(removed, Token);

        Assert.Null(await repository.FindByIdAsync(old.Id, Token));
        Assert.Equal(current.Id, Assert.Single(await repository.ListBySystemAsync(RuleSystemCatalog.DnD2024, Token)).Id);
        var found = await repository.FindRemovedAsync(old.Id, Token);
        Assert.NotNull(found);
        Assert.Equal(
            (old.Id, old.ContentHash, current.Id, WorldFactory.CreatedAt),
            (found.Id, found.ContentHash, found.ReplacedBy, found.RemovedAt));
        Assert.Equal(1, await database.GetCollection<RemovedRulePluginDocument>(RemovedRulePluginDocument.CollectionName)
            .CountDocumentsAsync(_ => true, cancellationToken: Token));
    }

    [Fact]
    public async Task ACleanedUpPluginHasNoReplacementAndComesBackWithTheUndo()
    {
        var (repository, _) = await CreateAsync();
        var plugin = Plugin("1.0.0");
        await repository.AddAsync(plugin, Token);
        await repository.RemoveAsync(RemovedRulePlugin.CleanedUp(plugin, [], WorldFactory.CreatedAt), Token);

        var removed = (await repository.FindRemovedAsync(plugin.Id, Token))!;
        Assert.Equal((plugin.ContentHash, null), (removed.ContentHash, removed.ReplacedBy));
        Assert.Empty(await repository.ListAsync(Token));

        await repository.RestoreAsync(plugin, Token);
        await repository.RestoreAsync(plugin, Token);

        Assert.Null(await repository.FindRemovedAsync(plugin.Id, Token));
        Assert.Equal((plugin.Script, plugin.InstalledAt), (Assert.Single(await repository.ListAsync(Token)).Script, plugin.InstalledAt));
    }

    [Fact]
    public async Task ListsTheClaimsOfRemovedPluginsAndReadsADocumentWithoutThem()
    {
        var (repository, database) = await CreateAsync();
        var (oldest, old, current) = (Plugin("1.0.0"), Plugin("1.0.1"), Plugin("1.0.2"));
        var claim = new ReplacementClaim(
            CompendiumEntryId.From("dnd-2024:item:second-lamp"), CompendiumEntryId.From("dnd-2024:item:first-lamp"), IsActive: true);
        await repository.RemoveAsync(
            RemovedRulePlugin.From(new RulePluginReplacement(old, current), [claim], WorldFactory.CreatedAt), Token);
        await repository.RemoveAsync(
            RemovedRulePlugin.From(new RulePluginReplacement(oldest, current), [claim], WorldFactory.CreatedAt), Token);
        await database.GetCollection<RemovedRulePluginDocument>(RemovedRulePluginDocument.CollectionName).UpdateOneAsync(
            document => document.Id == oldest.Id.Value,
            Builders<RemovedRulePluginDocument>.Update.Unset(document => document.Claims),
            cancellationToken: Token);

        var found = Assert.Single(await repository.ListRemovedWithClaimsAsync(RuleSystemCatalog.DnD2024, Token));

        Assert.Equal(old.Id, found.Id);
        Assert.Equal([claim with { IsActive = false }], found.Claims);
        Assert.Empty((await repository.FindRemovedAsync(oldest.Id, Token))!.Claims);
        Assert.Empty(await repository.ListRemovedWithClaimsAsync(RuleSystemId.From("dnd"), Token));
    }

    [Fact]
    public async Task ReadsACampaignWithoutPinnedMajorAsMajorOne()
    {
        var database = mongo.NewDatabase();
        var campaigns = new MongoCampaignRepository(database);
        var gameMaster = UserId.New();
        var campaign = CampaignFactory.Start(WorldFactory.Own(gameMaster), gameMaster);
        campaign.ConfirmRuleSystemUpgrade(3, WorldFactory.CreatedAt);
        await campaigns.AddAsync(campaign, Token);

        Assert.Equal(3, (await campaigns.FindByIdAsync(campaign.Id, Token))!.RuleSystemMajor);

        await database.GetCollection<CampaignDocument>(CampaignDocument.CollectionName).UpdateOneAsync(
            document => document.Id == campaign.Id,
            Builders<CampaignDocument>.Update.Unset(document => document.RuleSystemMajor),
            cancellationToken: Token);

        Assert.Equal(1, (await campaigns.FindByIdAsync(campaign.Id, Token))!.RuleSystemMajor);
    }

    private async Task<(MongoRulePluginRepository Repository, IMongoDatabase Database)> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new RulePluginIndexes().CreateAsync(database, Token);
        return (new MongoRulePluginRepository(database, new RulePluginCache()), database);
    }

    private static RulePlugin Plugin(string version) =>
        RulePlugin.Install(
            PluginManifest.Create(
                RuleSystemCatalog.DnD2024,
                PluginVersion.From(version),
                ApiVersion.From("1.0"),
                new Dictionary<string, string> { ["en"] = "D&D", ["de"] = "D&D" },
                ["en", "de"],
                "proprietary"),
            $$"""{"id":"dnd-2024","version":"{{version}}"}""",
            "definePlugin({});",
            """{"entries":[]}""",
            WorldFactory.CreatedAt);
}
