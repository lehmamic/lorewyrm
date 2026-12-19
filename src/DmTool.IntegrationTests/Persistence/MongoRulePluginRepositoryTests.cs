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
