using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Characters;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoCharacterRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresTheDraftAndLaterTheState()
    {
        var repository = await CreateAsync();
        var character = Start(CampaignId.New());
        await repository.AddAsync(character, Token);

        character.SaveDraft("abilities", """{"level":1}""", "Mira", Now);
        await repository.UpdateAsync(character, Token);
        var resumed = (await repository.FindByIdAsync(character.Id, Token))!;

        Assert.Equal(new WorkflowDraft("creation", "abilities", """{"level":1}""", Now), resumed.Draft);
        Assert.Equal((character.OwnerId, character.CampaignId), (resumed.OwnerId, resumed.CampaignId));
        Assert.Equal(CharacterStatus.Draft, resumed.Status);

        resumed.CompleteWorkflow(Now);
        await repository.UpdateAsync(resumed, Token);
        var completed = (await repository.FindByIdAsync(character.Id, Token))!;

        Assert.Equal("""{"level":1}""", completed.State);
        Assert.Equal("Mira", completed.Name);
        Assert.Null(completed.Draft);
    }

    [Fact]
    public async Task StoresTheOtherLevelsOfACreation()
    {
        var repository = await CreateAsync();
        var character = Start(CampaignId.New());
        character.SaveDraft("review", """{"level":1}""", "Mira", Now);
        character.ContinueCreation("level-up", "training", """{"level":2}""", Now);
        character.ContinueCreation("level-up", "training", """{"level":3}""", Now);
        character.ReturnToPreviousLevel(Now);
        await repository.AddAsync(character, Token);

        var resumed = (await repository.FindByIdAsync(character.Id, Token))!;

        Assert.Equal(character.Draft, resumed.Draft);
        Assert.Single(resumed.Draft!.CreationLevels.Passed);
        Assert.Single(resumed.Draft.CreationLevels.Waiting);
    }

    [Fact]
    public async Task AnOutlineShowsWhoSeesACharacterAndCannotBeSaved()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoCharacterRepository(database);
        var campaign = CampaignId.New();
        var draft = Start(campaign);
        var active = Start(campaign);
        active.SaveDraft("review", """{"level":1}""", "Mira", Now);
        active.CompleteWorkflow(Now);
        await repository.AddAsync(draft, Token);
        await repository.AddAsync(active, Token);
        await database.GetCollection<BsonDocument>(CharacterDocument.CollectionName).UpdateManyAsync(
            new BsonDocument(), new BsonDocument("$unset", new BsonDocument("status", 1)), cancellationToken: Token);

        var outlines = (await repository.ListOutlinesByCampaignAsync(campaign, Token)).ToDictionary(outline => outline.Id);

        Assert.Equal(
            (active.OwnerId, "Mira", CharacterStatus.Active, true),
            (outlines[active.Id].OwnerId, outlines[active.Id].Name, outlines[active.Id].Status, outlines[active.Id].IsShownToTheParty));
        Assert.Equal((CharacterStatus.Draft, false), (outlines[draft.Id].Status, outlines[draft.Id].IsShownToTheParty));
        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(outlines[active.Id], Token));
        Assert.Equal("""{"level":1}""", (await repository.FindByIdAsync(active.Id, Token))!.State);
    }

    [Fact]
    public async Task StoresAliasesAndLoadsDocumentsWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoCharacterRepository(database);
        var character = Start(CampaignId.New());
        character.ChangeAliases(["Red Mira"], Now);
        await repository.AddAsync(character, Token);

        Assert.Equal(["Red Mira"], (await repository.FindByIdAsync(character.Id, Token))!.Aliases);

        await database.GetCollection<CharacterDocument>(CharacterDocument.CollectionName).UpdateOneAsync(
            document => document.Id == character.Id,
            Builders<CharacterDocument>.Update.Unset(document => document.Aliases),
            cancellationToken: Token);

        Assert.Empty((await repository.FindByIdAsync(character.Id, Token))!.Aliases);
    }

    [Fact]
    public async Task StoresImagesAndLoadsDocumentsWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoCharacterRepository(database);
        var character = Start(CampaignId.New());
        var images = new CharacterImages(ImageId.New(), ImageId.New());
        character.ChangeImages(images, Now);
        await repository.AddAsync(character, Token);

        var loaded = (await repository.FindByIdAsync(character.Id, Token))!;
        Assert.Equal(images, loaded.Images);

        loaded.ChangeImages(images with { AvatarImageId = null }, Now);
        await repository.UpdateAsync(loaded, Token);
        Assert.Equal(new CharacterImages(null, images.CoverImageId), (await repository.FindByIdAsync(character.Id, Token))!.Images);

        await database.GetCollection<CharacterDocument>(CharacterDocument.CollectionName).UpdateOneAsync(
            document => document.Id == character.Id,
            Builders<CharacterDocument>.Update.Unset(document => document.AvatarImageId).Unset(document => document.CoverImageId),
            cancellationToken: Token);

        Assert.Equal(CharacterImages.None, (await repository.FindByIdAsync(character.Id, Token))!.Images);
    }

    [Fact]
    public async Task StoresAdditionsAndRemovedOnesAndLoadsDocumentsWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoCharacterRepository(database);
        var character = Start(CampaignId.New());
        character.SaveDraft("class", """{"level":1}""", "Mira", Now);
        character.CompleteWorkflow(Now);
        character.AddAddition(CompendiumEntryId.From("dnd-2024:tongue:heron"), "speaker", "Marsh", true, Now);
        character.AddAddition(CompendiumEntryId.From("dnd-2024:item:charm"), null, null, false, Now);
        character.AddAddition(CompendiumEntryId.From("dnd-2024:item:oar"), null, "Lent", true, Now);
        character.RemoveAddition(CompendiumEntryId.From("dnd-2024:item:oar"), Now);
        await repository.AddAsync(character, Token);

        var stored = (await repository.FindByIdAsync(character.Id, Token))!;
        Assert.Equal(character.Additions, stored.Additions);
        Assert.Equal(character.RemovedAdditions, stored.RemovedAdditions);
        Assert.Single(stored.RemovedAdditions);

        await database.GetCollection<CharacterDocument>(CharacterDocument.CollectionName).UpdateOneAsync(
            document => document.Id == character.Id,
            Builders<CharacterDocument>.Update.Unset(document => document.Additions).Unset(document => document.RemovedAdditions),
            cancellationToken: Token);

        var without = (await repository.FindByIdAsync(character.Id, Token))!;
        Assert.Empty(without.Additions);
        Assert.Empty(without.RemovedAdditions);
    }

    [Fact]
    public async Task ListsTheLiveCharactersThatShowAnImage()
    {
        var repository = await CreateAsync();
        var image = ImageId.New();
        var asAvatar = Pictured(new CharacterImages(image, null));
        var asCover = Pictured(new CharacterImages(ImageId.New(), image));
        var deleted = Pictured(new CharacterImages(image, image));
        deleted.Delete(Now);

        foreach (var character in new[] { asAvatar, asCover, deleted, Pictured(new CharacterImages(ImageId.New(), null)), Start(null) })
        {
            await repository.AddAsync(character, Token);
        }

        var listed = await repository.ListByImageAsync(image, Token);
        Assert.Equivalent(new[] { asAvatar.Id, asCover.Id }, listed.Select(character => character.Id), strict: true);
        Assert.Empty(await repository.ListByImageAsync(ImageId.New(), Token));
    }

    [Fact]
    public async Task ListsTheLiveCharactersOfACampaign()
    {
        var repository = await CreateAsync();
        var campaign = CampaignId.New();
        var live = Start(campaign);
        var deleted = Start(campaign);
        deleted.Delete(Now);

        foreach (var character in new[] { live, deleted, Start(CampaignId.New()) })
        {
            await repository.AddAsync(character, Token);
        }

        Assert.Equal([live.Id], (await repository.ListByCampaignAsync(campaign, Token)).Select(character => character.Id));
    }

    [Fact]
    public async Task ListsTheLiveCharactersOfAnOwnerAcrossCampaigns()
    {
        var repository = await CreateAsync();
        var owner = UserId.New();
        var inCampaign = Start(CampaignId.New(), owner);
        var free = Start(null, owner);
        var deleted = Start(null, owner);
        deleted.Delete(Now);

        foreach (var character in new[] { inCampaign, free, deleted, Start(null), ForCampaign() })
        {
            await repository.AddAsync(character, Token);
        }

        var listed = await repository.ListByOwnerAsync(owner, Token);
        Assert.Equivalent(new[] { inCampaign.Id, free.Id }, listed.Select(character => character.Id), strict: true);
    }

    [Fact]
    public async Task StoresStatusHistoryOriginAndTheCampaignItWasCreatedFor()
    {
        var repository = await CreateAsync();
        var original = ForCampaign();
        original.SaveDraft("review", "{}", "Mira", Now);
        original.CompleteWorkflow(Now);
        var copy = original.TransferTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Now);
        copy.ChangeOwner(UserId.New(), Now);
        copy.AssignTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Now.Plus(Duration.FromDays(1)));
        copy.ChangeStatus(CharacterStatus.Retired, Now);
        await repository.AddAsync(original, Token);
        await repository.AddAsync(copy, Token);

        var loaded = (await repository.FindByIdAsync(copy.Id, Token))!;

        Assert.Equal(
            (copy.Status, copy.OwnerId, copy.CampaignId, copy.Origin, copy.CreatedForCampaignId),
            (loaded.Status, loaded.OwnerId, loaded.CampaignId, loaded.Origin, loaded.CreatedForCampaignId));
        Assert.Equal(copy.Assignments, loaded.Assignments);
        Assert.Null((await repository.FindByIdAsync(original.Id, Token))!.OwnerId);
    }

    [Fact]
    public async Task StoresPlayValuesCalculationAndTheNpc()
    {
        var repository = await CreateAsync();
        var article = ArticleId.New();
        var character = Character.StartForNpc(
            article, CampaignId.New(), RuleSystemCatalog.DnD2024, "Vex", "create", "class", "{}", StateVersions.Current, Now);
        character.CompleteWorkflow(Now);
        character.ChangePlay("""{"used":{"hitPoints":4}}""", Now);
        character.RecordCalculation(new CharacterCalculation(
            "0.6.0", Now, """{"values":{}}""", new Dictionary<string, string> { ["en"] = "[]" }));
        await repository.AddAsync(character, Token);

        var loaded = (await repository.FindByIdAsync(character.Id, Token))!;

        Assert.Equal((character.Play, article), (loaded.Play, loaded.NpcArticleId!.Value));
        Assert.Equivalent(character.Calculation, loaded.Calculation, strict: true);

        loaded.JoinGroup(UserId.New(), Now);
        loaded.ReturnToNpc(UserId.New(), Now);
        await repository.UpdateAsync(loaded, Token);

        var companion = (await repository.FindByIdAsync(character.Id, Token))!;
        Assert.Equal(
            (null, article, Now), (companion.NpcArticleId, companion.CompanionArticleId, companion.NpcReturnRequestedAt));
    }

    [Fact]
    public async Task StoresWhenACalculationFailed()
    {
        var repository = await CreateAsync();
        var character = Start(CampaignId.New());
        character.SaveDraft("review", "{}", "Mira", Now);
        character.CompleteWorkflow(Now);
        character.RecordFailedCalculation(Now);
        await repository.AddAsync(character, Token);

        var loaded = (await repository.FindByIdAsync(character.Id, Token))!;

        Assert.Equal(Now, loaded.CalculationFailedAt);
    }

    [Fact]
    public async Task StoresTheStateVersionAndTellsNoPacksFromUnknownPacks()
    {
        var repository = await CreateAsync();
        Dictionary<ContentPackId, string>?[] calculated =
            [null, [], new() { [ContentPackId.From("dnd-2024-core")] = "1.1.0" }];

        foreach (var packs in calculated)
        {
            var character = Start(CampaignId.New());
            character.SaveDraft("review", "{}", "Mira", Now);
            character.CompleteWorkflow(Now);
            character.KeepStateFor(PluginVersion.From("1.2.0"));
            character.RecordCalculation(new CharacterCalculation(
                "1.3.0",
                Now,
                "{}",
                new Dictionary<string, string>(),
                packs,
                packs?.ToDictionary(pack => CompendiumEntryId.From("dnd-2024:spell:ember-dart"), pack => new UsedEntry(pack.Key, ContentPackId.From("open")))));
            await repository.AddAsync(character, Token);

            var loaded = (await repository.FindByIdAsync(character.Id, Token))!;

            Assert.Equal("1.2.0", loaded.StateVersion.Value);
            Assert.Equal(packs, loaded.Calculation!.ContentPacks);
            Assert.Equal(character.Calculation!.UsedEntries, loaded.Calculation.UsedEntries);
        }
    }

    [Theory]
    [InlineData(null, CharacterStatus.Draft)]
    [InlineData("{}", CharacterStatus.Active)]
    public async Task ReadsADocumentFromBeforeTheHistory(string? state, CharacterStatus status)
    {
        var database = mongo.NewDatabase();
        var (id, campaign, owner) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        await database.GetCollection<BsonDocument>(CharacterDocument.CollectionName).InsertOneAsync(
            new BsonDocument
            {
                ["_id"] = Binary(id),
                ["campaignId"] = Binary(campaign),
                ["ownerId"] = Binary(owner),
                ["ruleSystemId"] = "dnd-2024",
                ["name"] = "Mira",
                ["state"] = state is null ? BsonNull.Value : state,
                ["draft"] = BsonNull.Value,
                ["createdAt"] = Now.ToDateTimeUtc(),
                ["updatedAt"] = BsonNull.Value,
                ["deletedAt"] = BsonNull.Value,
            },
            cancellationToken: Token);
        var repository = new MongoCharacterRepository(database);

        var character = Assert.Single(await repository.ListByCampaignAsync(CampaignId.From(campaign), Token));

        Assert.Equal((status, UserId.From(owner)), (character.Status, character.OwnerId!.Value));
        Assert.Equal([new CampaignAssignment(CampaignId.From(campaign), Now, null)], character.Assignments);
        Assert.Equal((null, null, null), (character.Play, character.Calculation, character.NpcArticleId));
        Assert.Equal("0.9.1", character.StateVersion.Value);
    }

    [Fact]
    public async Task RefusesAStaleSave()
    {
        var repository = await CreateAsync();
        var character = Start(CampaignId.New());
        await repository.AddAsync(character, Token);
        var first = (await repository.FindByIdAsync(character.Id, Token))!;
        var stale = (await repository.FindByIdAsync(character.Id, Token))!;

        first.SaveDraft("background", "{}", "First", Now);
        await repository.UpdateAsync(first, Token);
        stale.SaveDraft("class", "{}", "Stale", Now);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(stale, Token));
        Assert.Equal("First", (await repository.FindByIdAsync(character.Id, Token))!.Name);
    }

    private static BsonBinaryData Binary(Guid value) => new(value, GuidRepresentation.Standard);

    private static Character ForCampaign() =>
        Character.StartForCampaign(CampaignId.New(), null, RuleSystemCatalog.DnD2024, "creation", "class", "{}", StateVersions.Current, Now);

    private static Character Pictured(CharacterImages images)
    {
        var character = Start(CampaignId.New());
        character.ChangeImages(images, Now);
        return character;
    }

    private static Character Start(CampaignId? campaign, UserId? owner = null) =>
        Character.Start(campaign, owner ?? UserId.New(), RuleSystemCatalog.DnD2024, "creation", "class", "{}", StateVersions.Current, Now);

    private async Task<MongoCharacterRepository> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new CharacterIndexes().CreateAsync(database, Token);
        return new MongoCharacterRepository(database);
    }
}
