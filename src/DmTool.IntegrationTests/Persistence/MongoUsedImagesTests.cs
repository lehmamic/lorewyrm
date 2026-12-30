using DmTool.Application.Cleanup;
using DmTool.Domain.Appearances;
using DmTool.Domain.Characters;
using DmTool.Domain.Cleanups;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Images;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Infrastructure.Persistence.Characters;
using DmTool.Infrastructure.Persistence.Cleanup;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.Worlds;
using DmTool.Testing;
using MongoDB.Driver;
using NodaTime;
using static DmTool.Testing.BookSectionFactory;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoUsedImagesTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly UserId _owner = UserId.New();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AnEmptyDatabaseUsesNothing() => Assert.Empty(await UsedAsync());

    [Fact]
    public async Task CoversAndAvatarsAreUsedAlsoWhenTheirObjectIsDeleted()
    {
        var (worldCover, campaignCover, avatar, cover) = (ImageId.New(), ImageId.New(), ImageId.New(), ImageId.New());
        var world = World.CreateOwn(_owner, "Aerthos", null, Appearance.Default with { CoverImageId = worldCover }, Now);
        world.Delete(0, Now);
        await new MongoWorldRepository(_database).AddAsync(world, Token);
        await new MongoWorldRepository(_database).AddAsync(WorldFactory.Own(_owner), Token);

        var campaign = Domain.Campaigns.Campaign.Start(
            WorldFactory.Own(_owner), _owner, Domain.Campaigns.CampaignKind.Campaign, "One", null,
            RuleSystemCatalog.Get(RuleSystemCatalog.DnD2024), 1, 1, Domain.Campaigns.Party.Empty,
            Domain.Campaigns.Rhythm.ByArrangement, Appearance.Default with { CoverImageId = campaignCover }, Now);
        campaign.Delete(Now);
        await new MongoCampaignRepository(_database).AddAsync(campaign, Token);

        var character = Character.StartForCampaign(
            campaign.Id, _owner, RuleSystemCatalog.DnD2024, "create", "class", "{}", PluginVersion.From("1.0.0"), Now);
        character.ChangeImages(new CharacterImages(avatar, cover), Now);
        character.Delete(Now);
        await new MongoCharacterRepository(_database).AddAsync(character, Token);

        Assert.Equivalent(new[] { worldCover, campaignCover, avatar, cover }, await UsedAsync(), strict: true);
    }

    [Fact]
    public async Task PicturesOfTheCompendiumAreUsedAlsoInRemovedLayersAndSections()
    {
        var (live, removed) = (Image(), Image());
        await new MongoCompendiumRepository(_database, new CompendiumEntryCache()).SaveAsync(
            [Layered("dnd-2024:item:lamp", Layer(image: live), Layer("other", image: removed, removedAt: Now)), Entry()], Token);
        var section = new BookSectionImage("map.png", ImageId.New());
        var books = new MongoBookContentRepository(_database);
        await books.SaveAsync([Section(images: [section])], Token);
        await books.SetRetiredAsync(ContentPackId.From("dnd-2024-sample"), Now, Token);
        var cover = ImageId.New();
        await new MongoContentPackRepository(_database, new ContentPackCache()).SaveAsync(PackWithCover(cover), Token);

        Assert.Equivalent(new[] { live.ImageId, removed.ImageId, section.ImageId, cover }, await UsedAsync(), strict: true);
    }

    [Fact]
    public async Task PicturesOfTheJournalAreUsedUntilTheUndoEnds()
    {
        var (image, cover) = (Image(), ImageId.New());
        var section = new BookSectionImage("map.png", ImageId.New());
        var journal = new MongoCleanupJournal(_database);
        var cleanup = new StartedCleanup(CleanupId.New(), Now, _owner.Value);
        await journal.AddAsync(
            cleanup, new CleanedUpEntry(CompendiumEntryId.From("dnd-2024:item:lamp"), [Layer(image: image)]), Token);
        await journal.AddAsync(cleanup, new CleanedUpSection(new(Section(images: [section]), Now)), Token);
        await journal.AddAsync(cleanup, new CleanedUpPack(PackWithCover(cover), IsDeleted: true), Token);

        Assert.Equivalent(new[] { image.ImageId, section.ImageId, cover }, await UsedAsync(), strict: true);

        await journal.DeleteAsync(cleanup.Id, Token);
        Assert.Empty(await UsedAsync());
    }

    private Task<IReadOnlySet<ImageId>> UsedAsync() => new MongoUsedImages(_database).ListAsync(Token);

    private static ContentPack PackWithCover(ImageId cover) =>
        new(
            ContentPackId.From("dnd-2024-sample"), RuleSystemCatalog.DnD2024, "1.0.0", "en", ["en"],
            [new ContentSource(Book, SourceKind.Book, Text("Sample"), "proprietary", null, Cover: cover)], "hash", 1, Now);
}
