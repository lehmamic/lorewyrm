using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Characters;
using DmTool.Infrastructure.Persistence.Migrations;
using DmTool.Infrastructure.Persistence.Statblocks;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoMigrationRunRepositoryTests : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly Duration Lease = Duration.FromMinutes(2);
    private static readonly PluginVersion Target = PluginVersion.From("1.1.0");

    private readonly MutableClock _clock = new(Now);
    private readonly IMongoDatabase _database;
    private readonly MongoMigrationRunRepository _repository;

    public MongoMigrationRunRepositoryTests(MongoFixture mongo)
    {
        _database = mongo.NewDatabase();
        _repository = new MongoMigrationRunRepository(_database, _clock);
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ARunIsStoredOncePerKeyWithEveryField()
    {
        await new MigrationIndexes().CreateAsync(_database, Token);
        var subject = MigrationSubject.Of(CharacterId.New());
        var run = MigrationRun.ForSubject(
            MigrationTrigger.Opened, subject, CampaignId.New(), RuleSystemCatalog.DnD2024, Target, Lease, Now);

        Assert.True(await _repository.AddIfMissingAsync(run, Token));
        Assert.False(await _repository.AddIfMissingAsync(
            MigrationRun.ForSubject(
                MigrationTrigger.Opened, subject, null, RuleSystemCatalog.DnD2024, Target, Lease, Now),
            Token));

        run.Finish(new MigrationCounts(Migrated: 1), Now);
        run.TakeBack(UserId.New(), Now);
        await _repository.UpdateAsync(run, Token);
        var stored = (await _repository.FindByKeyAsync(run.Key, Token))!;

        Assert.Equivalent(run, stored);
        Assert.Equal((run.Subject, run.CampaignId, run.RevertedBy), (stored.Subject, stored.CampaignId, stored.RevertedBy));
    }

    [Fact]
    public async Task ARunOverReplacedIdsIsStoredApartAndClaimedBeforeAYoungerOne()
    {
        await new MigrationIndexes().CreateAsync(_database, Token);
        var pair = new EntryReplacement(
            CompendiumEntryId.From("dnd-2024:item:old"), CompendiumEntryId.From("dnd-2024:item:new"));
        var run = MigrationRun.ForReplacements(
            RuleSystemCatalog.DnD2024, [pair], new ReplacementCause("sample", "1.1.0"), Now);
        var install = Install();

        Assert.True(await _repository.AddIfMissingAsync(install, Token));
        Assert.True(await _repository.AddIfMissingAsync(run, Token));
        Assert.False(await _repository.AddIfMissingAsync(
            MigrationRun.ForReplacements(RuleSystemCatalog.DnD2024, [pair], new ReplacementCause("other", "2"), Now), Token));

        Assert.Equal(1, await _database.GetCollection<BsonDocument>("migrationRuns")
            .CountDocumentsAsync(FilterDefinition<BsonDocument>.Empty, cancellationToken: Token));
        var stored = Assert.Single(await _repository.ListReplacementRunsAsync(RuleSystemCatalog.DnD2024, Token));
        Assert.Equivalent(run, stored);
        Assert.Equal(2, (await _repository.ListNewestAsync(10, Token)).Count);

        var first = (await _repository.ClaimDueAsync(Lease, Token))!;
        var second = (await _repository.ClaimDueAsync(Lease, Token))!;
        Assert.Equal((run.Id, install.Id), (first.Id, second.Id));
        Assert.Null(await _repository.ClaimDueAsync(Lease, Token));

        first.Finish(new MigrationCounts(Migrated: 1), Now);
        await _repository.UpdateAsync(first, Token);
        Assert.Equal(MigrationRunStatus.Completed, (await _repository.FindByIdAsync(run.Id, Token))!.Status);
    }

    [Fact]
    public async Task AStaleRunIsRefused()
    {
        var run = Install();
        await _repository.AddIfMissingAsync(run, Token);
        var stale = (await _repository.FindByIdAsync(run.Id, Token))!;
        run.Begin();
        await _repository.UpdateAsync(run, Token);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => _repository.UpdateAsync(stale, Token));
    }

    [Fact]
    public async Task ARunIsClaimedByOneReplicaUntilItsLeaseExpires()
    {
        var run = Install();
        await _repository.AddIfMissingAsync(run, Token);

        var claims = await Task.WhenAll(_repository.ClaimDueAsync(Lease, Token), _repository.ClaimDueAsync(Lease, Token));
        Assert.Equal(run.Id, Assert.Single(claims.OfType<MigrationRun>()).Id);

        _clock.Advance(Lease);
        var resumed = (await _repository.ClaimDueAsync(Lease, Token))!;
        resumed.Finish(new MigrationCounts(Migrated: 1), _clock.Now);
        await _repository.UpdateAsync(resumed, Token);
        Assert.Null(await _repository.ClaimDueAsync(Lease, Token));

        resumed.TakeBack(UserId.New(), _clock.Now);
        await _repository.UpdateAsync(resumed, Token);
        Assert.Equal(MigrationRunStatus.Reverting, (await _repository.ClaimDueAsync(Lease, Token))!.Status);
    }

    [Fact]
    public async Task ItemsKeepTheWholeBackupAndAreCounted()
    {
        var run = MigrationRunId.New();
        var character = Ready();
        character.StartWorkflow("level-up", "points", """{"level":2}""", Now);
        character.ChangePlay("""{"used":{"hitPoints":4}}""", Now);
        character.RecordCalculation(new CharacterCalculation("1.0.0", Now, "{}", new Dictionary<string, string> { ["en"] = "[]" }));
        var backup = CharacterBackup.Of(character);
        character.Migrate(backup with { StateVersion = Target });
        var migrated = MigrationItem.Migrated(run, backup, character);
        var statblock = Statblock.Create(CampaignId.New(), "Guard", """{"ac":14}""", null, StateVersions.Current, Now);
        await _repository.SaveItemAsync(migrated, Token);
        await _repository.SaveItemAsync(migrated, Token);
        await _repository.SaveItemAsync(MigrationItem.Migrated(run, StatblockBackup.Of(statblock), statblock), Token);
        await _repository.SaveItemAsync(
            new MigrationItem(run, MigrationSubject.Of(CharacterId.New()), MigrationOutcome.Failed, "Broken", "Why"), Token);

        var stored = (await _repository.FindItemAsync(run, migrated.Subject, Token))!;

        Assert.Equal(backup.Fingerprint, stored.Character!.Fingerprint);
        Assert.Equal(backup.Draft, stored.Character.Draft);
        Assert.Equal(backup.Calculation!.Rolls, stored.Character.Calculation!.Rolls);
        Assert.Equal(migrated.Fingerprint, stored.Fingerprint);
        Assert.Equal(new MigrationCounts(Migrated: 2, Failed: 1), (await _repository.CountItemsAsync([run], Token))[run]);
        Assert.Contains(
            await _repository.ListItemsAsync(run, Token),
            item => item is { Name: "Broken", Message: "Why", Outcome: MigrationOutcome.Failed });
        var backups = await _repository.ReadStateBackupsAsync(Token).ToArrayAsync(Token);
        Assert.Equal(2, backups.Length);
        Assert.All(backups, item => Assert.Equal(MigrationOutcome.Migrated, item.Outcome));
    }

    [Fact]
    public async Task ABackupKeepsTheAdditionsForItsFingerprint()
    {
        var run = MigrationRunId.New();
        var character = Ready();
        character.AddAddition(CompendiumEntryId.From("dnd-2024:tongue:heron"), "speaker", "Marsh", true, Now);
        var backup = CharacterBackup.Of(character);
        var item = MigrationItem.Migrated(run, backup, character);
        await _repository.SaveItemAsync(item, Token);

        var stored = (await _repository.FindItemAsync(run, item.Subject, Token))!;

        Assert.Equal(backup.Fingerprint, stored.Character!.Fingerprint);
        Assert.Equal(backup.Additions, stored.Character.Additions);
    }

    [Fact]
    public async Task ExpiredItemsAreDeletedByAnIndex()
    {
        await new MigrationIndexes().CreateAsync(_database, Token);
        var item = new MigrationItem(
            MigrationRunId.New(), MigrationSubject.Of(CharacterId.New()), MigrationOutcome.Failed, "Mira");
        await _repository.SaveItemAsync(item, Token);
        var items = _database.GetCollection<BsonDocument>(MigrationItemDocument.CollectionName);

        await _repository.SetExpiryAsync(item.RunId, Now, Token);
        var stored = await items.Find(FilterDefinition<BsonDocument>.Empty).SingleAsync(Token);
        Assert.Equal(BsonType.DateTime, stored["expiresAt"].BsonType);

        await _repository.SetExpiryAsync(item.RunId, null, Token);
        stored = await items.Find(FilterDefinition<BsonDocument>.Empty).SingleAsync(Token);
        Assert.True(stored.GetValue("expiresAt", BsonNull.Value).IsBsonNull);

        var ttl = (await (await items.Indexes.ListAsync(Token)).ToListAsync(Token))
            .Single(index => index["name"] == "expires_ttl");
        Assert.Equal(0, ttl["expireAfterSeconds"].ToInt32());
    }

    [Fact]
    public async Task CandidatesAreTheLiveOnesOfAnotherVersionWithTheirHold()
    {
        var characters = new MongoCharacterRepository(_database);
        var (former, current, deleted) = (Ready(), Ready(), Ready());
        var hold = new MigrationHold(Target, MigrationHoldReason.Failed, Now, MigrationRunId.New());
        former.HoldMigration(hold);
        current.KeepStateFor(Target);
        deleted.Delete(Now);
        foreach (var character in new[] { former, current, deleted })
        {
            await characters.AddAsync(character, Token);
        }

        var candidate = Assert.Single(
            await characters.ListMigrationCandidatesAsync(RuleSystemCatalog.DnD2024, null, Target, Token));
        Assert.Equal((former.Id, StateVersions.Current, hold), (candidate.Id, candidate.StateVersion, candidate.Refused.Find(1)));
        Assert.Equal(hold, (await characters.FindByIdAsync(former.Id, Token))!.MigrationHold);
        Assert.Single(await characters.ListMigrationCandidatesAsync(
            RuleSystemCatalog.DnD2024, former.CampaignId, Target, Token));
        Assert.Empty(await characters.ListMigrationCandidatesAsync(
            RuleSystemCatalog.DnD2024, CampaignId.New(), Target, Token));

        var statblocks = new MongoStatblockRepository(_database);
        var statblock = Statblock.Create(CampaignId.New(), "Guard", "{}", null, StateVersions.Current, Now);
        await statblocks.AddAsync(statblock, Token);
        Assert.Single(await statblocks.ListMigrationCandidatesAsync([statblock.CampaignId], Target, Token));
        Assert.Empty(await statblocks.ListMigrationCandidatesAsync([CampaignId.New()], Target, Token));
    }

    [Fact]
    public async Task RefusedVersionsAreKeptPerMajorLineAlsoWithoutTheField()
    {
        var characters = new MongoCharacterRepository(_database);
        var character = Ready();
        var failed = new MigrationHold(Target, MigrationHoldReason.Failed, Now, MigrationRunId.New());
        var takenBack = new MigrationHold(
            PluginVersion.From("2.0.0"), MigrationHoldReason.TakenBack, Now, MigrationRunId.New());
        character.HoldMigration(failed);
        character.HoldMigration(takenBack);
        await characters.AddAsync(character, Token);

        var stored = (await characters.FindByIdAsync(character.Id, Token))!;
        Assert.Equal((takenBack, failed, takenBack),
            (stored.MigrationHold, stored.RefusedMigrations.Find(1), stored.RefusedMigrations.Find(2)));

        await _database.GetCollection<BsonDocument>(CharacterDocument.CollectionName).UpdateOneAsync(
            FilterDefinition<BsonDocument>.Empty,
            Builders<BsonDocument>.Update.Unset("refusedMigrations"),
            cancellationToken: Token);

        stored = (await characters.FindByIdAsync(character.Id, Token))!;
        Assert.Equal((null, takenBack), (stored.RefusedMigrations.Find(1), stored.RefusedMigrations.Find(2)));
        var candidate = Assert.Single(
            await characters.ListMigrationCandidatesAsync(RuleSystemCatalog.DnD2024, null, Target, Token));
        Assert.Equal((null, takenBack), (candidate.Refused.Find(1), candidate.Refused.Find(2)));
    }

    private static MigrationRun Install() => MigrationRun.ForInstall(RuleSystemCatalog.DnD2024, Target, Now);

    private static Character Ready() => CharacterFactory.InCampaign(CampaignId.New(), "Mira");
}
