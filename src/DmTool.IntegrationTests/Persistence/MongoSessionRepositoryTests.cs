using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Persistence.Notifications;
using DmTool.Infrastructure.Persistence.Sessions;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoSessionRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly LocalDateTime Friday = new(2026, 12, 4, 19, 30);

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresPollVotesAndPlan()
    {
        var repository = await CreateAsync();
        var (player, scene, world) = (UserId.New(), ArticleId.New(), WorldId.New());
        var task = new PrepTask(PrepTaskId.New(), "Print maps", true);
        var session = Create(CampaignId.New());
        session.Schedule(Friday.PlusDays(7), Now);
        session.OpenPoll([Friday, Friday.PlusDays(1)], Now);
        session.ProposeDate(Friday.PlusDays(2), player, Now);
        session.Vote(session.Proposals[0].Id, player, DateVote.Maybe, Now);
        session.RemoveProposal(session.Proposals[1].Id, Now);
        session.ChangeScenes(scene, [scene], Now);
        session.ChangePrepTasks([task], Now);
        session.ChangeGuestWorld(world, Now);
        await repository.AddAsync(session, Token);

        var loaded = (await repository.FindByIdAsync(session.Id, Token))!;

        Assert.Equal((session.Title, SessionStatus.DatePoll, (LocalDateTime?)null), (loaded.Title, loaded.Status, loaded.Date));
        Assert.Equal(Friday.PlusDays(7), loaded.LastDate);
        Assert.Equal(
            session.Proposals.Select(proposal => (proposal.Id, proposal.Date, proposal.ProposedBy, proposal.RemovedAt)),
            loaded.Proposals.Select(proposal => (proposal.Id, proposal.Date, proposal.ProposedBy, proposal.RemovedAt)));
        Assert.Equal(DateVote.Maybe, loaded.Proposals[0].Votes[player]);
        Assert.Equal((scene, world), (loaded.Plan.Value.StartSceneId, loaded.Plan.Value.GuestWorldId));
        Assert.Equal([scene], loaded.Plan.Value.ExpectedSceneIds);
        Assert.Equal([task], loaded.Plan.Value.PrepTasks);

        loaded.FixDate(loaded.Proposals[0].Id, Now);
        await repository.UpdateAsync(loaded, Token);
        Assert.Equal(Friday, (await repository.FindByIdAsync(session.Id, Token))!.Date);
        Assert.Equal([session.Id], (await repository.ListByGuestWorldAsync(world, Token)).Select(found => found.Id));
    }

    [Fact]
    public async Task StoresPathNotesAndFights()
    {
        var repository = await CreateAsync();
        var session = Create(CampaignId.New());
        var combatant = new Combatant(
            CombatantId.New(),
            "Cave Toad",
            CombatantSource.OfEntry(CompendiumEntryId.From("dnd-2024:monster:cave-toad")),
            CombatantSide.Enemy,
            2,
            []);
        var encounterId = EncounterId.New();
        session.ChangePath(
            [
                new SessionPathStep(SessionPathStepId.New(), ArticleId.New(), null, Now),
                new SessionPathStep(SessionPathStepId.New(), null, "They bribed the guard", Now),
            ],
            Now);
        session.ChangeNotes("The baron lies", Now);
        session.StartFight(encounterId, [Contender.Of(combatant, null, new FighterValues(2, 18, "2d20kl1+2"))], Now);
        var fighters = session.Run.Value.Fights[0].Fighters;
        session.ChangeFight(
            encounterId,
            1,
            fighters[1].Id,
            [
                .. fighters.Select(fighter => new FighterState(
                    fighter.Id, 12, 18, 3, [new FighterCondition(CompendiumEntryId.From("dnd-2024:rule:prone"), 1)], false, 5)),
            ],
            [],
            Now);
        session.ChangeFight(encounterId, 1, fighters[1].Id, [], [fighters[0].Id], Now);
        await repository.AddAsync(session, Token);

        var loaded = (await repository.FindByIdAsync(session.Id, Token))!.Run.Value;

        Assert.Equal(session.Run.Value.Path, loaded.Path);
        Assert.Equal("The baron lies", loaded.Notes);
        Assert.Equivalent(session.Run.Value.Fights, loaded.Fights, strict: true);
        Assert.Equal((fighters[0].Id, 3), (Assert.Single(loaded.Fights[0].Removed).Id, loaded.Fights[0].Removed[0].Damage));
        Assert.Equal(5, loaded.Fights[0].Fighters[0].TemporaryHitPoints);
    }

    [Fact]
    public async Task ReadsAFighterStoredWithoutTemporaryHitPoints()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoSessionRepository(database);
        var session = Create(CampaignId.New());
        var goblins = new Combatant(
            CombatantId.New(), "Goblin", CombatantSource.OfStatblock(StatblockId.New()), CombatantSide.Enemy, 1, []);
        session.StartFight(EncounterId.New(), [Contender.Of(goblins, null, FighterValues.Unknown)], Now);
        await repository.AddAsync(session, Token);
        var sessions = database.GetCollection<BsonDocument>(SessionDocument.CollectionName);
        var stored = await sessions.Find(Builders<BsonDocument>.Filter.Empty).SingleAsync(Token);
        Assert.True(stored["run"]["fights"][0]["fighters"][0].AsBsonDocument.Contains("temporaryHitPoints"));
        stored["run"]["fights"][0]["fighters"][0].AsBsonDocument.Remove("temporaryHitPoints");
        await sessions.ReplaceOneAsync(Builders<BsonDocument>.Filter.Empty, stored, cancellationToken: Token);

        var fighter = (await repository.FindByIdAsync(session.Id, Token))!.Run.Value.Fights[0].Fighters[0];

        Assert.Equal(0, fighter.TemporaryHitPoints);
    }

    [Fact]
    public async Task ReadsAFightStoredWithoutRemovedFighters()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoSessionRepository(database);
        var campaignId = CampaignId.New();
        var session = Create(campaignId);
        session.StartFight(
            EncounterId.New(), [Contender.Of(CharacterFactory.InCampaign(campaignId, "Mira"), FighterValues.Unknown)], Now);
        await repository.AddAsync(session, Token);
        var sessions = database.GetCollection<BsonDocument>(SessionDocument.CollectionName);
        var stored = await sessions.Find(Builders<BsonDocument>.Filter.Empty).SingleAsync(Token);
        Assert.True(stored["run"]["fights"][0].AsBsonDocument.Contains("removed"));
        stored["run"]["fights"][0].AsBsonDocument.Remove("removed");
        await sessions.ReplaceOneAsync(Builders<BsonDocument>.Filter.Empty, stored, cancellationToken: Token);

        var fight = (await repository.FindByIdAsync(session.Id, Token))!.Run.Value.Fights[0];

        Assert.Equal("Mira", Assert.Single(fight.Fighters).Name);
        Assert.Empty(fight.Removed);
    }

    [Fact]
    public async Task StoresLootMarksAndReadsAFightStoredWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoSessionRepository(database);
        var campaignId = CampaignId.New();
        var session = Create(campaignId);
        var encounterId = EncounterId.New();
        session.StartFight(
            encounterId, [Contender.Of(CharacterFactory.InCampaign(campaignId, "Mira"), FighterValues.Unknown)], Now);
        var fighter = session.Run.Value.Fights[0].Fighters[0].Id;
        session.MarkLoot(
            encounterId,
            [
                new LootMark(fighter, LootItem.OfText("2d6 gold"), 1, [-3, 12], isHandedOut: false, null),
                new LootMark(
                    fighter, LootItem.OfEntry(CompendiumEntryId.From("dnd-2024:item:rope")), 2, [], isHandedOut: true,
                    CharacterId.New()),
            ],
            Now);
        await repository.AddAsync(session, Token);

        var loaded = (await repository.FindByIdAsync(session.Id, Token))!.Run.Value.Fights[0];
        Assert.Equivalent(session.Run.Value.Fights[0].LootMarks, loaded.LootMarks, strict: true);

        var sessions = database.GetCollection<BsonDocument>(SessionDocument.CollectionName);
        var stored = await sessions.Find(Builders<BsonDocument>.Filter.Empty).SingleAsync(Token);
        Assert.True(stored["run"]["fights"][0].AsBsonDocument.Contains("lootMarks"));
        stored["run"]["fights"][0].AsBsonDocument.Remove("lootMarks");
        await sessions.ReplaceOneAsync(Builders<BsonDocument>.Filter.Empty, stored, cancellationToken: Token);

        Assert.Empty((await repository.FindByIdAsync(session.Id, Token))!.Run.Value.Fights[0].LootMarks);
    }

    [Fact]
    public async Task StoresAddedNpcsAndReadsARunWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoSessionRepository(database);
        var session = Create(CampaignId.New());
        var (scene, npc) = (ArticleId.New(), ArticleId.New());
        session.AddNpc(scene, npc, Now);
        await repository.AddAsync(session, Token);

        Assert.Equal([new SessionNpc(scene, npc)], (await repository.FindByIdAsync(session.Id, Token))!.Run.Value.Npcs);

        await database.GetCollection<BsonDocument>(SessionDocument.CollectionName)
            .UpdateManyAsync(new BsonDocument(), new BsonDocument("$unset", new BsonDocument("run.npcs", 1)), cancellationToken: Token);

        Assert.Empty((await repository.FindByIdAsync(session.Id, Token))!.Run.Value.Npcs);
    }

    [Fact]
    public async Task StoresAbsentCharactersAndReadsARunWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoSessionRepository(database);
        var session = Create(CampaignId.New());
        var character = CharacterId.New();
        session.SetCharacterPresence(character, isPresent: false, Now);
        await repository.AddAsync(session, Token);

        Assert.Equal([character], (await repository.FindByIdAsync(session.Id, Token))!.Run.Value.AbsentCharacterIds);

        await database.GetCollection<BsonDocument>(SessionDocument.CollectionName).UpdateManyAsync(
            new BsonDocument(), new BsonDocument("$unset", new BsonDocument("run.absentCharacterIds", 1)), cancellationToken: Token);

        Assert.Empty((await repository.FindByIdAsync(session.Id, Token))!.Run.Value.AbsentCharacterIds);
    }

    [Fact]
    public async Task ReadsADocumentWithoutARun()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoSessionRepository(database);
        var session = Create(CampaignId.New());
        await repository.AddAsync(session, Token);
        await database.GetCollection<BsonDocument>(SessionDocument.CollectionName).UpdateManyAsync(
            Builders<BsonDocument>.Filter.Empty, Builders<BsonDocument>.Update.Unset("run"), cancellationToken: Token);

        var run = (await repository.FindByIdAsync(session.Id, Token))!.Run.Value;

        Assert.Empty(run.Path);
        Assert.Empty(run.Fights);
        Assert.Empty(run.Notes);
    }

    [Fact]
    public async Task ReadsAFighterStoredWithoutInitiativeDice()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoSessionRepository(database);
        var campaignId = CampaignId.New();
        var session = Create(campaignId);
        var character = CharacterFactory.InCampaign(campaignId, "Mira");
        session.StartFight(EncounterId.New(), [Contender.Of(character, new FighterValues(3, null, "2d20kl1+3"))], Now);
        await repository.AddAsync(session, Token);
        var sessions = database.GetCollection<BsonDocument>(SessionDocument.CollectionName);
        Assert.Equal(
            "2d20kl1+3", (await repository.FindByIdAsync(session.Id, Token))!.Run.Value.Fights[0].Fighters[0].InitiativeDice);

        var stored = await sessions.Find(Builders<BsonDocument>.Filter.Empty).SingleAsync(Token);
        Assert.True(stored["run"]["fights"][0]["fighters"][0].AsBsonDocument.Contains("initiativeDice"));
        stored["run"]["fights"][0]["fighters"][0].AsBsonDocument.Remove("initiativeDice");
        await sessions.ReplaceOneAsync(Builders<BsonDocument>.Filter.Empty, stored, cancellationToken: Token);

        var fighter = (await repository.FindByIdAsync(session.Id, Token))!.Run.Value.Fights[0].Fighters[0];

        Assert.Equal((3, null), (fighter.InitiativeBonus, fighter.InitiativeDice));
    }

    [Fact]
    public async Task RemembersWhenThePollWasCancelled()
    {
        var repository = await CreateAsync();
        var session = Create(CampaignId.New());
        session.OpenPoll([Friday], Now);
        session.CancelPoll(Now);
        await repository.AddAsync(session, Token);

        Assert.Equal(Now, (await repository.FindByIdAsync(session.Id, Token))!.PollCancelledAt);
    }

    [Fact]
    public async Task ListsTheLiveSessionsOfCampaigns()
    {
        var repository = await CreateAsync();
        var (first, second) = (CampaignId.New(), CampaignId.New());
        var live = new[] { Create(first), Create(second) };
        var deleted = Create(first);
        deleted.Delete(Now);

        foreach (var session in new[] { live[0], live[1], deleted, Create(CampaignId.New()) })
        {
            await repository.AddAsync(session, Token);
        }

        var listed = await repository.ListByCampaignsAsync([first, second], Token);
        Assert.Equivalent(live.Select(session => session.Id), listed.Select(session => session.Id), strict: true);
    }

    [Fact]
    public async Task TellsWhichOfTheGivenSessionsAreDeletedAndLeavesOutThePurgedOnes()
    {
        var repository = await CreateAsync();
        var (live, deleted, other) = (Create(CampaignId.New()), Create(CampaignId.New()), Create(CampaignId.New()));
        deleted.Delete(Now);
        other.Delete(Now);
        foreach (var session in new[] { live, deleted, other })
        {
            await repository.AddAsync(session, Token);
        }

        var deletions = await repository.FindDeletionsAsync([live.Id, deleted.Id, SessionId.New()], Token);

        Assert.Equal(2, deletions.Count);
        Assert.Null(deletions[live.Id]);
        Assert.Equal(Now, deletions[deleted.Id]);
    }

    [Fact]
    public async Task RefusesAStaleSave()
    {
        var repository = await CreateAsync();
        var session = Create(CampaignId.New());
        await repository.AddAsync(session, Token);
        var first = (await repository.FindByIdAsync(session.Id, Token))!;
        var stale = (await repository.FindByIdAsync(session.Id, Token))!;

        first.Rename("First", Now);
        await repository.UpdateAsync(first, Token);
        stale.Rename("Stale", Now);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(stale, Token));
        Assert.Equal("First", (await repository.FindByIdAsync(session.Id, Token))!.Title);
    }

    [Fact]
    public async Task ListsTheHeadsOfThePlayedSessionsOfACampaign()
    {
        var repository = await CreateAsync();
        var campaign = CampaignId.New();
        var played = Play(Create(campaign));
        var deleted = Play(Create(campaign));
        deleted.Delete(Now);
        foreach (var session in new[] { played, deleted, Create(campaign), Play(Create(CampaignId.New())) })
        {
            await repository.AddAsync(session, Token);
        }

        Assert.Equal(
            [new PlayedSession(played.Id, "Session 1", Friday, Now)],
            await repository.ListPlayedAsync(campaign, Token));
    }

    private static Session Play(Session session)
    {
        session.Schedule(Friday, Now);
        session.MarkPlayed(Now);
        return session;
    }

    [Fact]
    public async Task NotificationsAreReadPerRecipient()
    {
        var database = mongo.NewDatabase();
        await new NotificationIndexes().CreateAsync(database, Token);
        var repository = new MongoNotificationRepository(database);
        var (mira, tom, host) = (UserId.New(), UserId.New(), UserId.New());
        var session = Create(CampaignId.New());
        var opened = Notification.Create(mira, NotificationKind.PollOpened, session, host, null, Now);
        var newest = Notification.Create(mira, NotificationKind.DateFixed, session, host, Friday, Now.Plus(Duration.FromHours(1)));
        await repository.AddAsync([opened, newest, Notification.Create(tom, NotificationKind.PollOpened, session, host, null, Now)], Token);

        await repository.MarkReadAsync(mira, [newest.Id], null, [], Now, Token);
        var mine = await repository.ListNewestAsync(mira, 40, Token);
        Assert.Equal([newest.Id, opened.Id], mine.Select(notification => notification.Id));
        Assert.Equal([true, false], mine.Select(notification => notification.ReadAt is not null));
        Assert.Equal(Friday, mine[0].Date);
        Assert.Single(await repository.ListNewestAsync(mira, 1, Token));

        await repository.MarkReadAsync(mira, null, null, [], Now, Token);
        Assert.All(await repository.ListNewestAsync(mira, 40, Token), notification => Assert.NotNull(notification.ReadAt));
        Assert.Null(Assert.Single(await repository.ListNewestAsync(tom, 40, Token)).ReadAt);
    }

    private static Session Create(CampaignId campaign) => Session.Create(campaign, "Session 1", null, Now);

    private async Task<MongoSessionRepository> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new SessionIndexes().CreateAsync(database, Token);
        return new MongoSessionRepository(database);
    }
}
