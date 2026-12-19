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

    [Fact]
    public async Task SearchesUsersByNameAndEmailSortedByName()
    {
        var (repository, _) = await CreateAsync();
        foreach (var (name, email) in new[]
                 {
                     ("zoe", "zoe@example.com"), ("Änne Müller", "a.mueller@example.com"), ("Bob", "bob+dm@example.com"),
                     ((string?)null, "nameless@example.com"),
                 })
        {
            await repository.AddAsync(new User(UserId.New(), Guid.NewGuid().ToString(), name, email, UserFaker.CreatedAt, null), Token);
        }

        async Task<string[]> Emails(string? text, int skip = 0, int take = 10) =>
            [.. (await repository.SearchAsync(text, null, skip, take, Token)).Users.Select(user => user.Email!)];

        Assert.Equal(["nameless@example.com", "a.mueller@example.com", "bob+dm@example.com", "zoe@example.com"], await Emails(null));
        Assert.Equal(["a.mueller@example.com"], await Emails("MÜLLER"));
        Assert.Equal(["zoe@example.com"], await Emails("ZOE@"));
        Assert.Equal(["bob+dm@example.com"], await Emails("b+dm"));
        Assert.Empty(await Emails(".*"));
        Assert.Equal(["bob+dm@example.com"], await Emails(null, 2, 1));
        Assert.Equal(4, (await repository.SearchAsync("example.com", null, 0, 1, Token)).TotalCount);

        var bob = Assert.Single((await repository.SearchAsync("bob", null, 0, 1, Token)).Users);
        Assert.Equal(bob.Id, Assert.Single((await repository.SearchAsync(null, [bob.Id], 0, 10, Token)).Users).Id);
        Assert.Equal(0, (await repository.SearchAsync("zoe", [bob.Id], 0, 10, Token)).TotalCount);
        Assert.Equal(0, (await repository.SearchAsync(null, [], 0, 10, Token)).TotalCount);
    }

    private async Task<(MongoUserRepository Repository, IMongoDatabase Database)> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new UserIndexes().CreateAsync(database, Token);
        return (new MongoUserRepository(database), database);
    }
}
