using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Users;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoUserRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresAndLoadsAUser()
    {
        var (repository, _) = await CreateAsync();
        var user = new UserFaker().Generate();
        user.SyncFromIdentityProvider("Changed Name", user.Email, Instant.FromUtc(2026, 12, 2, 8, 30, 15));

        await repository.AddAsync(user, Token);

        var byId = await repository.FindByIdAsync(user.Id, Token);
        var bySubject = await repository.FindBySubjectAsync(user.Subject, Token);

        Assert.NotNull(byId);
        Assert.Equal(user.Id, byId.Id);
        Assert.Equal(user.Subject, byId.Subject);
        Assert.Equal("Changed Name", byId.DisplayName);
        Assert.Equal(user.Email, byId.Email);
        Assert.Equal(user.CreatedAt, byId.CreatedAt);
        Assert.Equal(user.UpdatedAt, byId.UpdatedAt);
        Assert.Equal(user.Id, bySubject?.Id);
    }

    [Fact]
    public async Task StoresIdsAsStandardUuidsAndInstantsAsDates()
    {
        var (repository, database) = await CreateAsync();
        var user = new UserFaker().Generate();

        await repository.AddAsync(user, Token);

        var raw = await database.GetCollection<BsonDocument>(UserDocument.CollectionName)
            .Find(FilterDefinition<BsonDocument>.Empty)
            .SingleAsync(Token);

        Assert.Equal(BsonBinarySubType.UuidStandard, raw["_id"].AsBsonBinaryData.SubType);
        Assert.Equal(BsonType.DateTime, raw["createdAt"].BsonType);
        Assert.Equal(user.Subject, raw["subject"].AsString);
    }

    [Fact]
    public async Task ReturnsNullForUnknownUsers()
    {
        var (repository, _) = await CreateAsync();

        Assert.Null(await repository.FindByIdAsync(UserId.New(), Token));
        Assert.Null(await repository.FindBySubjectAsync("unknown", Token));
    }

    [Fact]
    public async Task UpdatesAUser()
    {
        var (repository, _) = await CreateAsync();
        var user = new UserFaker().Generate();
        await repository.AddAsync(user, Token);

        user.SyncFromIdentityProvider("New Name", "new@example.com", Instant.FromUtc(2026, 12, 3, 8, 0));
        await repository.UpdateAsync(user, Token);

        var loaded = await repository.FindByIdAsync(user.Id, Token);
        Assert.Equal("New Name", loaded?.DisplayName);
        Assert.Equal("new@example.com", loaded?.Email);
    }

    [Fact]
    public async Task RejectsASecondUserWithTheSameSubject()
    {
        var (repository, _) = await CreateAsync();
        var first = new UserFaker().Generate();
        var second = new User(UserId.New(), first.Subject, "Other", null, first.CreatedAt, null);
        await repository.AddAsync(first, Token);

        await Assert.ThrowsAsync<DuplicateUserException>(() => repository.AddAsync(second, Token));
    }

    private async Task<(MongoUserRepository Repository, IMongoDatabase Database)> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new UserIndexes().CreateAsync(database, Token);
        return (new MongoUserRepository(database), database);
    }
}
