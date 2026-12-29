using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Characters;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoCharacterSecretRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private readonly UserId _author = UserId.New();
    private readonly Character _character = CharacterFactory.InCampaign(CampaignId.New(), "Mira");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresEveryField()
    {
        var repository = await CreateAsync();
        var secret = Create("The heir");
        secret.ReleaseIn(_character, Now + Duration.FromMinutes(1));
        secret.Delete(Now + Duration.FromMinutes(2));
        await repository.AddAsync(secret, Token);

        var loaded = (await repository.FindByIdAsync(secret.Id, Token))!;

        Assert.Equal(
            (_character.Id, _author, new CharacterSecretContent("The heir", "x"), secret.Release),
            (loaded.CharacterId, loaded.AuthorId, loaded.Content, loaded.Release));
        Assert.Equal(
            (Now, secret.UpdatedAt, secret.DeletedAt), (loaded.CreatedAt, loaded.UpdatedAt, loaded.DeletedAt));
        Assert.Null(await repository.FindByIdAsync(CharacterSecretId.New(), Token));
    }

    [Fact]
    public async Task ListsAndCountsTheLiveSecretsOldestFirst()
    {
        var repository = await CreateAsync();
        var second = Create("Second", minute: 1);
        var first = Create("First");
        var deleted = Create("Deleted");
        deleted.Delete(Now);
        var ofAnother = Create("Another author", minute: 2, author: UserId.New());
        var elsewhere = CharacterSecret.Create(CharacterId.New(), _author, new CharacterSecretContent("Elsewhere", null), Now);
        await AddAsync(repository, second, first, deleted, ofAnother, elsewhere);

        Assert.Equal(
            [first.Id, second.Id, ofAnother.Id],
            (await repository.ListByCharacterAsync(_character.Id, Token)).Select(secret => secret.Id));
        Assert.Equal(2, await repository.CountAsync(_character.Id, _author, Token));
    }

    [Fact]
    public async Task ListsTheReleasedSecretsWithTheDeletedOnes()
    {
        var repository = await CreateAsync();
        var released = Create("Released");
        released.ReleaseIn(_character, Now);
        var deleted = Create("Deleted", minute: 1);
        deleted.ReleaseIn(_character, Now);
        deleted.Delete(Now);
        var withdrawn = Create("Withdrawn");
        withdrawn.ReleaseIn(_character, Now);
        withdrawn.EndRelease(Now);
        await AddAsync(repository, released, deleted, withdrawn, Create("Private"));

        Assert.Equal(
            [released.Id, deleted.Id],
            (await repository.ListReleasedWithDeletedAsync(_character.Id, Token)).Select(secret => secret.Id));
    }

    [Fact]
    public async Task RefusesASaveOnAnOlderVersion()
    {
        var repository = await CreateAsync();
        var secret = Create("The heir");
        await repository.AddAsync(secret, Token);
        var first = (await repository.FindByIdAsync(secret.Id, Token))!;
        var second = (await repository.FindByIdAsync(secret.Id, Token))!;
        first.EndRelease(Now);
        second.ReleaseIn(_character, Now);

        await repository.UpdateAsync(first, Token);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(second, Token));
        await repository.UpdateAsync(first, Token);
        Assert.Null((await repository.FindByIdAsync(secret.Id, Token))!.Release);
    }

    [Fact]
    public async Task AReleaseStillFitsTheCharacterAfterBothWereStored()
    {
        var database = mongo.NewDatabase();
        var characters = new MongoCharacterRepository(database);
        var repository = new MongoCharacterSecretRepository(database);
        await characters.AddAsync(_character, Token);
        var stored = (await characters.FindByIdAsync(_character.Id, Token))!;
        var secret = Create("The heir");
        secret.ReleaseIn(stored, Now);
        await repository.AddAsync(secret, Token);

        var loaded = (await repository.FindByIdAsync(secret.Id, Token))!;

        Assert.True(loaded.IsReleasedIn((await characters.FindByIdAsync(_character.Id, Token))!));
    }

    [Fact]
    public async Task TheSecretsExpireWithTheirDeletedCharacterAndStayWithARestoredOne()
    {
        var database = mongo.NewDatabase();
        await new CharacterSecretIndexes().CreateAsync(database, Token);
        await new CharacterIndexes().CreateAsync(database, Token);
        var repository = new MongoCharacterSecretRepository(database);
        var secret = Create("The heir");
        secret.ReleaseIn(_character, Now);
        var elsewhere = CharacterSecret.Create(CharacterId.New(), _author, new CharacterSecretContent("Elsewhere", null), Now);
        await AddAsync(repository, secret, elsewhere);
        var raw = database.GetCollection<BsonDocument>(CharacterSecretDocument.CollectionName);
        async Task<BsonDocument[]> ExpiringAsync() =>
            [.. await raw.Find(Builders<BsonDocument>.Filter.Type("characterDeletedAt", BsonType.DateTime)).ToListAsync(Token)];

        Assert.Empty(await ExpiringAsync());
        await repository.SetCharacterDeletedAtAsync(_character.Id, Now, Token);

        var expiring = Assert.Single(await ExpiringAsync());
        Assert.Equal((secret.Id.Value, Now.ToDateTimeUtc()), (expiring["_id"].AsGuid, expiring["characterDeletedAt"].ToUniversalTime()));
        Assert.Equal(
            await ExpiryAsync(database, CharacterDocument.CollectionName, "deleted_ttl"),
            await ExpiryAsync(database, CharacterSecretDocument.CollectionName, "character_deleted_ttl"));

        await repository.SetCharacterDeletedAtAsync(_character.Id, null, Token);

        Assert.Empty(await ExpiringAsync());
        var restored = Assert.Single(await repository.ListByCharacterAsync(_character.Id, Token));
        Assert.Equal(
            (secret.Content, secret.Release, secret.UpdatedAt), (restored.Content, restored.Release, restored.UpdatedAt));
        await repository.UpdateAsync(restored, Token);
    }

    private static async Task<int> ExpiryAsync(IMongoDatabase database, string collection, string index) =>
        (await (await database.GetCollection<BsonDocument>(collection).Indexes.ListAsync(Token)).ToListAsync(Token))
        .Single(known => known["name"] == index)["expireAfterSeconds"].ToInt32();

    private static async Task AddAsync(MongoCharacterSecretRepository repository, params CharacterSecret[] secrets)
    {
        foreach (var secret in secrets)
        {
            await repository.AddAsync(secret, Token);
        }
    }

    private CharacterSecret Create(string title, int minute = 0, UserId? author = null) =>
        CharacterSecret.Create(
            _character.Id, author ?? _author, new CharacterSecretContent(title, "x"), Now + Duration.FromMinutes(minute));

    private async Task<MongoCharacterSecretRepository> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new CharacterSecretIndexes().CreateAsync(database, Token);
        return new MongoCharacterSecretRepository(database);
    }
}
