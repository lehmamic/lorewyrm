using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Cleanup;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Cleanups;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Infrastructure.Persistence.Cleanup;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;
using static DmTool.Testing.BookSectionFactory;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoCleanupTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly ContentPackId Pack = ContentPackId.From(ContentPackFactory.Sample);
    private static readonly CompendiumEntryId Lamp = CompendiumEntryId.From("dnd-2024:item:lamp");
    private static readonly CompendiumEntryId Lantern = CompendiumEntryId.From("dnd-2024:item:lantern");
    private static readonly CompendiumEntryId Torch = CompendiumEntryId.From("dnd-2024:item:torch");

    private readonly IMongoDatabase _database = mongo.NewDatabase();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task TheJournalGivesBackEveryKindOfItem()
    {
        await new CleanupIndexes().CreateAsync(_database, Token);
        var journal = new MongoCleanupJournal(_database);
        var cleanup = new StartedCleanup(CleanupId.New(), Now, UserId.New().Value);
        var layer = Layer(removedAt: Now, image: Image()) with { Replaces = [Torch] };
        var section = new RetiredBookSection(Section(images: [new BookSectionImage("map.png", ImageId.New())]), Now);
        var pack = ContentPackFactory.Pack("1.0.0").Retire(Now);
        var plugin = Plugin();
        var image = ImageId.New();
        CleanedUpItem[] items =
        [
            new CleanedUpEntry(Lamp, [layer]), new CleanedUpSection(section), new CleanedUpPack(pack, IsDeleted: true),
            new CleanedUpPlugin(plugin), new CleanedUpImages([image]),
        ];
        foreach (var item in items)
        {
            await journal.AddAsync(cleanup, item, Token);
        }

        var found = (await journal.FindAsync(cleanup.Id, Token))!;

        Assert.Equal(Now, found.StartedAt);
        Assert.Null(await journal.FindAsync(CleanupId.New(), Token));
        var entry = Assert.Single(found.Items.OfType<CleanedUpEntry>());
        Assert.Equal((Lamp, Now, layer.Image!.ImageId), (entry.Id, entry.Layers[0].RemovedAt, entry.Layers[0].Image!.ImageId));
        Assert.Equal([Torch], entry.Layers[0].Replaces);
        var storedSection = Assert.Single(found.Items.OfType<CleanedUpSection>()).Section;
        Assert.Equal((section.Section.Id, Now), (storedSection.Section.Id, storedSection.RetiredAt));
        Assert.Equal(section.Section.Text.Texts, storedSection.Section.Text.Texts);
        Assert.Equal(section.Section.Images, storedSection.Section.Images);
        var storedPack = Assert.Single(found.Items.OfType<CleanedUpPack>());
        Assert.Equal((pack.Id, pack.Retirement, true), (storedPack.Former.Id, storedPack.Former.Retirement, storedPack.IsDeleted));
        var storedPlugin = Assert.Single(found.Items.OfType<CleanedUpPlugin>()).Plugin;
        Assert.Equal((plugin.Id, plugin.ContentHash, plugin.Script), (storedPlugin.Id, storedPlugin.ContentHash, storedPlugin.Script));
        Assert.Equal([image], Assert.Single(found.Items.OfType<CleanedUpImages>()).Ids);
    }

    [Fact]
    public async Task TheJournalEndsOnItsOwn()
    {
        await new CleanupIndexes().CreateAsync(_database, Token);

        var indexes = await (await _database.GetCollection<BsonDocument>(CleanedUpItemDocument.CollectionName)
            .Indexes.ListAsync(Token)).ToListAsync(Token);

        Assert.Contains(indexes, index => index.Contains("expireAfterSeconds"));
        await new MongoCleanupJournal(_database).AddAsync(
            new StartedCleanup(CleanupId.New(), Now, UserId.New().Value), new CleanedUpImages([ImageId.New()]), Token);
        var stored = await _database.GetCollection<BsonDocument>(CleanedUpItemDocument.CollectionName).Find(new BsonDocument()).SingleAsync(Token);
        Assert.Equal((Now + JournaledCleanup.Retention).ToDateTimeUtc(), stored["expiresAt"].ToUniversalTime());
    }

    [Fact]
    public async Task ADeletedEntryComesBackWithoutOverwritingWhatIsStored()
    {
        var repository = new MongoCompendiumRepository(_database, new CompendiumEntryCache());
        var entry = Layered(Lamp.Value, Layer(removedAt: Now), Layer("other", removedAt: Now));
        await repository.SaveAsync([entry], Token);
        await repository.DeleteAsync(Lamp, Token);
        Assert.False(await repository.ExistsAsync(Lamp, Token));

        await repository.SaveAsync([Layered(Lamp.Value, Layer(hash: "new"))], Token);
        await repository.RestoreMissingLayersAsync(Lamp, entry.Layers, Token);

        var stored = Assert.Single(await repository.FindByIdsAsync([Lamp], Token));
        Assert.Equal(2, stored.Layers.Count);
        Assert.False(stored.LayerOf(Pack)!.IsRemoved);
        Assert.True(stored.LayerOf(ContentPackId.From("other"))!.IsRemoved);

        await repository.DeleteAsync(Lamp, Token);
        await repository.RestoreMissingLayersAsync(Lamp, entry.Layers, Token);
        Assert.Equal(2, Assert.Single(await repository.FindByIdsAsync([Lamp], Token)).Layers.Count);
    }

    [Fact]
    public async Task RetiredSectionsAreListedDeletedAndBroughtBack()
    {
        var books = new MongoBookContentRepository(_database);
        var (retired, live) = (Section(), Section("dnd-2024:sample-book:magic:other", pack: "other"));
        await books.SaveAsync([retired, live], Token);
        await books.SetRetiredAsync(Pack, Now, Token);

        var listed = Assert.Single(await books.ListRetiredAsync(Pack, Token));
        Assert.Equal((retired.Id, Now), (listed.Section.Id, listed.RetiredAt));
        Assert.Equal([live.Id], await books.ReadLiveAsync(RuleSystemCatalog.DnD2024, Token).Select(section => section.Id).ToArrayAsync(Token));

        await books.DeleteAsync(Pack, [retired.Id], Token);
        Assert.Empty(await books.ListRetiredAsync(Pack, Token));
        await books.RestoreMissingAsync([listed], Token);
        await books.RestoreMissingAsync([listed], Token);

        Assert.Equal(Now, Assert.Single(await books.ListRetiredAsync(Pack, Token)).RetiredAt);
    }

    [Fact]
    public async Task ChoicesAndKeptClaimsJoinTheClaimsOfTheEntries()
    {
        await new EntryReplacementIndexes().CreateAsync(_database, Token);
        var choices = new MongoEntryReplacementRepository(_database);
        var compendium = new MongoCompendiumRepository(_database, new CompendiumEntryCache());
        await choices.ChooseAsync(new EntryReplacement(Lamp, Torch), Token);
        await choices.ChooseAsync(new EntryReplacement(Lamp, Lantern), Token);
        await choices.KeepClaimsAsync([new ReplacementClaim(Lamp, Torch, IsActive: true)], Token);
        await choices.KeepClaimsAsync([new ReplacementClaim(Lamp, Torch, IsActive: true)], Token);

        Assert.Equivalent(
            new[]
            {
                new ReplacementClaim(Lantern, Lamp, IsActive: false, IsChosen: true),
                new ReplacementClaim(Lamp, Torch, IsActive: false),
            },
            await ClaimsAsync(),
            strict: true);
        Assert.Empty((await compendium.ListReplacementsAsync(RuleSystemId.From("chess"), [], Token)).Claims);

        await choices.ForgetChoicesAsync([new EntryReplacement(Lamp, Torch)], Token);
        Assert.Equal(2, (await ClaimsAsync()).Count);
        await choices.ForgetChoicesAsync([new EntryReplacement(Lamp, Lantern)], Token);
        Assert.False(Assert.Single(await ClaimsAsync()).IsChosen);

        async Task<IReadOnlyCollection<ReplacementClaim>> ClaimsAsync() =>
            [.. (await compendium.ListReplacementsAsync(RuleSystemCatalog.DnD2024, [], Token)).Claims];
    }

    [Fact]
    public async Task ACleanedUpPackKeepsItsMarkAndCanBeDeleted()
    {
        var packs = new MongoContentPackRepository(_database, new ContentPackCache());
        await packs.SaveAsync(ContentPackFactory.Pack("1.0.0").Retire(Now).CleanUp(Now), Token);

        Assert.Equal(new PackRetirement(Now, null, Now), (await packs.FindByIdAsync(Pack, Token))!.Retirement);

        await packs.DeleteAsync(Pack, Token);
        Assert.Null(await packs.FindByIdAsync(Pack, Token));
    }

    [Fact]
    public async Task TheMajorsOfDeletedCampaignsAreListedToo()
    {
        var campaigns = new MongoCampaignRepository(_database);
        var owner = UserId.New();
        var campaign = CampaignFactory.Start(WorldFactory.Own(owner), owner);
        campaign.Delete(Now);
        await campaigns.AddAsync(campaign, Token);

        var listed = Assert.Single(await campaigns.ListRuleSystemsWithDeletedAsync(Token));

        Assert.Equal((campaign.Id, RuleSystemCatalog.DnD2024, 1, true), (listed.Id, listed.SystemId, listed.Major, listed.IsDeleted));
    }

    private static RulePlugin Plugin() =>
        RulePlugin.Install(
            PluginManifest.Create(
                RuleSystemCatalog.DnD2024, PluginVersion.From("1.0.0"), ApiVersion.From("1.0"),
                new Dictionary<string, string> { ["en"] = "D&D", ["de"] = "D&D" }, ["en", "de"], "proprietary"),
            """{"id":"dnd-2024","version":"1.0.0"}""", "definePlugin({});", """{"entries":[]}""", Now);
}
